const { onCall } = require('firebase-functions/v2/https');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore } = require('firebase-admin/firestore');
const logger = require('firebase-functions/logger');

// Get user profile
exports.getUserProfile = onCall(async (request) => {
  const { uid } = request.data;
  const authContext = request.auth;

  // Authentication check
  if (!authContext || !authContext.token) {
    throw new Error('Authentication required.');
  }

  // Authorization check - user can only access their own profile
  if (authContext.uid !== uid) {
    throw new Error('Access denied. You can only access your own profile.');
  }

  try {
    const db = getFirestore();
    const userDoc = await db.collection('Users').doc(uid).get();

    if (!userDoc.exists) {
      throw new Error('User profile not found.');
    }

    const userData = userDoc.data();

    return {
      success: true,
      data: {
        id: uid,
        firstName: userData.firstName || '',
        lastName: userData.lastName || '',
        fullName: `${userData.firstName || ''} ${userData.lastName || ''}`.trim(),
        email: userData.email || '',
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
      }
    };

  } catch (error) {
    logger.error('Error fetching user profile:', error);
    throw new Error(`Failed to fetch user profile: ${error.message}`);
  }
});

// Update user profile
exports.updateUserProfile = onCall(async (request) => {
  const { uid, profileData } = request.data;
  const authContext = request.auth;

  // Authentication check
  if (!authContext || !authContext.token) {
    throw new Error('Authentication required.');
  }

  // Authorization check - user can only update their own profile
  if (authContext.uid !== uid) {
    throw new Error('Access denied. You can only update your own profile.');
  }

  // Input validation
  if (!profileData || typeof profileData !== 'object') {
    throw new Error('Invalid profile data provided.');
  }

  // Allowed fields for update
  const allowedFields = [
    'firstName', 'lastName', 'phoneNumber', 'profilePicture'
  ];

  const updateData = {};
  for (const field of allowedFields) {
    if (profileData[field] !== undefined) {
      updateData[field] = profileData[field];
    }
  }

  updateData.updatedAt = new Date();

  try {
    const db = getFirestore();
    await db.collection('Users').doc(uid).update(updateData);

    // Fetch updated profile
    const updatedDoc = await db.collection('Users').doc(uid).get();
    const updatedData = updatedDoc.data();

    return {
      success: true,
      message: 'Profile updated successfully',
      data: {
        id: uid,
        firstName: updatedData.firstName || '',
        lastName: updatedData.lastName || '',
        fullName: `${updatedData.firstName || ''} ${updatedData.lastName || ''}`.trim(),
        email: updatedData.email || '',
        phoneNumber: updatedData.phoneNumber || '',
        profilePicture: updatedData.profilePicture || '',
        role: updatedData.role || 'user',
        isEmailVerified: updatedData.isEmailVerified || false,
        isProfileActive: updatedData.isProfileActive || false,
        points: updatedData.points || 0,
        orderCount: updatedData.orderCount || 0,
        verificationStatus: updatedData.verificationStatus || 'pending',
        createdAt: updatedData.createdAt?.toDate?.() || new Date(),
        updatedAt: updatedData.updatedAt?.toDate?.() || new Date(),
      }
    };

  } catch (error) {
    logger.error('Error updating user profile:', error);
    throw new Error(`Failed to update user profile: ${error.message}`);
  }
});

// Delete user account
exports.deleteUserAccount = onCall(async (request) => {
  const { uid, password } = request.data;
  const authContext = request.auth;

  // Authentication check
  if (!authContext || !authContext.token) {
    throw new Error('Authentication required.');
  }

  // Authorization check - user can only delete their own account
  if (authContext.uid !== uid) {
    throw new Error('Access denied. You can only delete your own account.');
  }

  // Password confirmation required
  if (!password || typeof password !== 'string') {
    throw new Error('Password confirmation is required to delete account.');
  }

  try {
    // Re-authenticate user before deletion
    const user = await getAuth().getUser(uid);
    await getAuth().signInWithEmailAndPassword(user.email, password);

    // Delete user from Firebase Auth
    await getAuth().deleteUser(uid);

    // Delete user data from Firestore
    const db = getFirestore();
    await db.collection('Users').doc(uid).delete();

    // Delete user addresses
    const addressesSnapshot = await db.collection('Users').doc(uid).collection('Addresses').get();
    const deleteAddressPromises = addressesSnapshot.docs.map(doc => doc.ref.delete());
    await Promise.all(deleteAddressPromises);

    logger.info(`User account deleted successfully: ${uid}`);

    return {
      success: true,
      message: 'Account deleted successfully.',
    };

  } catch (error) {
    logger.error('Error deleting user account:', error);
    
    if (error.code === 'auth/wrong-password') {
      throw new Error('Incorrect password. Please try again.');
    } else {
      throw new Error(`Failed to delete account: ${error.message}`);
    }
  }
});

// Get user points and statistics
exports.getUserStats = onCall(async (request) => {
  const { uid } = request.data;
  const authContext = request.auth;

  // Authentication check
  if (!authContext || !authContext.token) {
    throw new Error('Authentication required.');
  }

  // Authorization check - user can only access their own stats
  if (authContext.uid !== uid) {
    throw new Error('Access denied. You can only access your own statistics.');
  }

  try {
    const db = getFirestore();
    
    // Get user profile
    const userDoc = await db.collection('Users').doc(uid).get();
    if (!userDoc.exists) {
      throw new Error('User profile not found.');
    }
    const userData = userDoc.data();

    // Get user orders count
    const ordersSnapshot = await db.collection('Orders')
      .where('userId', '==', uid)
      .get();

    // Get total spent
    const totalSpent = ordersSnapshot.docs.reduce((total, doc) => {
      const orderData = doc.data();
      return total + (orderData.totalAmount || 0);
    }, 0);

    // Get recent orders
    const recentOrders = ordersSnapshot.docs
      .slice(0, 5)
      .map(doc => ({
        id: doc.id,
        orderStatus: doc.data().orderStatus || 'pending',
        totalAmount: doc.data().totalAmount || 0,
        orderDate: doc.data().orderDate?.toDate?.() || new Date(),
      }));

    return {
      success: true,
      data: {
        points: userData.points || 0,
        orderCount: userData.orderCount || 0,
        totalSpent: totalSpent,
        recentOrders: recentOrders,
        verificationStatus: userData.verificationStatus || 'pending',
        isEmailVerified: userData.isEmailVerified || false,
        isProfileActive: userData.isProfileActive || false,
      }
    };

  } catch (error) {
    logger.error('Error fetching user stats:', error);
    throw new Error(`Failed to fetch user statistics: ${error.message}`);
  }
});
