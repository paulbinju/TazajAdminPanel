const { onCall } = require('firebase-functions/v2/https');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore } = require('firebase-admin/firestore');
const logger = require('firebase-functions/logger');

exports.loginUser = onCall(async (request) => {
  const { email, password } = request.data;

  // Input validation
  if (!email || typeof email !== 'string' || !email.includes('@')) {
    logger.error('Invalid email provided for login.');
    throw new Error("Invalid request: 'email' must be a valid email address.");
  }

  if (!password || typeof password !== 'string' || password.length < 4) {
    logger.error('Invalid password provided for login.');
    throw new Error(
      "Invalid request: 'password' must be a string with at least 4 characters."
    );
  }

  try {
    // Sign in user with Firebase Auth
    const userCredential = await getAuth().signInWithEmailAndPassword(email.trim(), password.trim());
    const user = userCredential.user;

    // Get custom claims
    const idTokenResult = await user.getIdTokenResult();
    const isAdmin = idTokenResult.claims?.admin || false;

    // Fetch user profile from Firestore
    const db = getFirestore();
    const userDoc = await db.collection('Users').doc(user.uid).get();
    
    if (!userDoc.exists) {
      throw new Error('User profile not found. Please contact support.');
    }

    const userData = userDoc.data();

    // Fetch user addresses
    const addressesSnapshot = await db.collection('Users').doc(user.uid).collection('Addresses').get();
    const addresses = addressesSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
      createdAt: doc.data().createdAt?.toDate?.() || new Date(),
    }));

    // Fetch user orders (limit to recent 10)
    const ordersSnapshot = await db.collection('Orders')
      .where('userId', '==', user.uid)
      .orderBy('createdAt', 'desc')
      .limit(10)
      .get();
    
    const orders = ordersSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
      orderDate: doc.data().orderDate?.toDate?.() || new Date(),
      createdAt: doc.data().createdAt?.toDate?.() || new Date(),
    }));

    // Generate new token
    const token = await user.getIdToken();

    // Log success
    logger.info(`User logged in successfully: ${user.uid}`);

    // Return complete user data
    return {
      success: true,
      message: 'Login successful',
      user: {
        auth: {
          uid: user.uid,
          email: user.email,
          emailVerified: user.emailVerified,
          token: token,
          refreshToken: userCredential.credential?.token || "",
        },
        profile: {
          id: user.uid,
          firstName: userData.firstName || '',
          lastName: userData.lastName || '',
          fullName: `${userData.firstName || ''} ${userData.lastName || ''}`.trim(),
          email: userData.email || user.email,
          phoneNumber: userData.phoneNumber || '',
          profilePicture: userData.profilePicture || '',
          role: userData.role || 'user',
          isEmailVerified: userData.isEmailVerified || false,
          isProfileActive: userData.isProfileActive || false,
          points: userData.points || 0,
          orderCount: userData.orderCount || 0,
          verificationStatus: userData.verificationStatus || 'pending',
          createdAt: userData.createdAt?.toDate?.() || new Date(),
          updatedAt: userData.updatedAt?.toDate?.() || new Date(),
          isAdmin: isAdmin,
        },
        addresses: addresses,
        orders: orders,
      }
    };

  } catch (error) {
    // Log error
    logger.error('Error logging in user:', error);

    // Provide user-friendly error messages
    if (error.code === 'auth/user-not-found') {
      throw new Error('No user found with this email address.');
    } else if (error.code === 'auth/wrong-password') {
      throw new Error('Incorrect password. Please try again.');
    } else if (error.code === 'auth/invalid-email') {
      throw new Error('The email address is badly formatted.');
    } else if (error.code === 'auth/user-disabled') {
      throw new Error('This account has been disabled.');
    } else if (error.code === 'auth/too-many-requests') {
      throw new Error('Too many failed login attempts. Please try again later.');
    } else {
      throw new Error(`Login failed: ${error.message}`);
    }
  }
});
