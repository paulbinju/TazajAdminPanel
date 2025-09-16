const { onCall } = require('firebase-functions/v2/https');
const { getAuth } = require('firebase-admin/auth');
const logger = require('firebase-functions/logger');

exports.sendPasswordResetEmail = onCall(async (request) => {
  const { email } = request.data;

  // Input validation
  if (!email || typeof email !== 'string' || !email.includes('@')) {
    logger.error('Invalid email provided for password reset.');
    throw new Error("Invalid request: 'email' must be a valid email address.");
  }

  try {
    // Send password reset email
    await getAuth().generatePasswordResetLink(email.trim());

    // Log success
    logger.info(`Password reset email sent to: ${email}`);

    return {
      success: true,
      message: 'Password reset email sent successfully. Please check your email inbox.',
    };

  } catch (error) {
    // Log error
    logger.error('Error sending password reset email:', error);

    // Provide user-friendly error messages
    if (error.code === 'auth/user-not-found') {
      throw new Error('No user found with this email address.');
    } else if (error.code === 'auth/invalid-email') {
      throw new Error('The email address is badly formatted.');
    } else if (error.code === 'auth/too-many-requests') {
      throw new Error('Too many password reset attempts. Please try again later.');
    } else {
      throw new Error(`Password reset failed: ${error.message}`);
    }
  }
});

exports.confirmPasswordReset = onCall(async (request) => {
  const { oobCode, newPassword } = request.data;

  // Input validation
  if (!oobCode || typeof oobCode !== 'string') {
    logger.error('Invalid OOB code provided for password reset confirmation.');
    throw new Error("Invalid request: 'oobCode' must be provided.");
  }

  if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 6) {
    logger.error('Invalid new password provided for password reset confirmation.');
    throw new Error("Invalid request: 'newPassword' must be at least 6 characters long.");
  }

  try {
    // Confirm password reset
    await getAuth().verifyPasswordResetCode(oobCode);
    await getAuth().confirmPasswordReset(oobCode, newPassword);

    // Log success
    logger.info('Password reset confirmed successfully.');

    return {
      success: true,
      message: 'Password reset successfully. You can now login with your new password.',
    };

  } catch (error) {
    // Log error
    logger.error('Error confirming password reset:', error);

    // Provide user-friendly error messages
    if (error.code === 'auth/invalid-action-code') {
      throw new Error('Invalid or expired reset code. Please request a new password reset.');
    } else if (error.code === 'auth/weak-password') {
      throw new Error('Password is too weak. Please choose a stronger password.');
    } else {
      throw new Error(`Password reset confirmation failed: ${error.message}`);
    }
  }
});
