const { onCall } = require('firebase-functions/v2/https');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore } = require('firebase-admin/firestore');
const logger = require('firebase-functions/logger');

// Get user addresses
exports.getUserAddresses = onCall(async (request) => {
  const { uid } = request.data;
  const authContext = request.auth;

  // Authentication check
  if (!authContext || !authContext.token) {
    throw new Error('Authentication required.');
  }

  // Authorization check - user can only access their own addresses
  if (authContext.uid !== uid) {
    throw new Error('Access denied. You can only access your own addresses.');
  }

  try {
    const db = getFirestore();
    const addressesSnapshot = await db.collection('Users').doc(uid).collection('Addresses').get();

    const addresses = addressesSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
      createdAt: doc.data().createdAt?.toDate?.() || new Date(),
    }));

    return {
      success: true,
      data: addresses,
      count: addresses.length
    };

  } catch (error) {
    logger.error('Error fetching user addresses:', error);
    throw new Error(`Failed to fetch addresses: ${error.message}`);
  }
});

// Add new address
exports.addAddress = onCall(async (request) => {
  const { uid, addressData } = request.data;
  const authContext = request.auth;

  // Authentication check
  if (!authContext || !authContext.token) {
    throw new Error('Authentication required.');
  }

  // Authorization check - user can only add addresses to their own account
  if (authContext.uid !== uid) {
    throw new Error('Access denied. You can only add addresses to your own account.');
  }

  // Input validation
  if (!addressData || typeof addressData !== 'object') {
    throw new Error('Invalid address data provided.');
  }

  const requiredFields = ['name', 'phoneNumber', 'street', 'city', 'state', 'postalCode', 'country'];
  for (const field of requiredFields) {
    if (!addressData[field] || typeof addressData[field] !== 'string') {
      throw new Error(`Missing or invalid field: ${field}`);
    }
  }

  try {
    const db = getFirestore();
    
    // If this is the first address, make it the default
    const existingAddresses = await db.collection('Users').doc(uid).collection('Addresses').get();
    const isFirstAddress = existingAddresses.empty;

    const newAddress = {
      name: addressData.name.trim(),
      phoneNumber: addressData.phoneNumber.trim(),
      street: addressData.street.trim(),
      city: addressData.city.trim(),
      state: addressData.state.trim(),
      postalCode: addressData.postalCode.trim(),
      country: addressData.country.trim(),
      selectedAddress: isFirstAddress, // First address becomes default
      createdAt: new Date(),
    };

    const docRef = await db.collection('Users').doc(uid).collection('Addresses').add(newAddress);

    return {
      success: true,
      message: 'Address added successfully',
      data: {
        id: docRef.id,
        ...newAddress,
      }
    };

  } catch (error) {
    logger.error('Error adding address:', error);
    throw new Error(`Failed to add address: ${error.message}`);
  }
});

// Update address
exports.updateAddress = onCall(async (request) => {
  const { uid, addressId, addressData } = request.data;
  const authContext = request.auth;

  // Authentication check
  if (!authContext || !authContext.token) {
    throw new Error('Authentication required.');
  }

  // Authorization check - user can only update their own addresses
  if (authContext.uid !== uid) {
    throw new Error('Access denied. You can only update your own addresses.');
  }

  // Input validation
  if (!addressId || typeof addressId !== 'string') {
    throw new Error('Invalid address ID provided.');
  }

  if (!addressData || typeof addressData !== 'object') {
    throw new Error('Invalid address data provided.');
  }

  try {
    const db = getFirestore();
    
    // Check if address exists
    const addressDoc = await db.collection('Users').doc(uid).collection('Addresses').doc(addressId).get();
    if (!addressDoc.exists) {
      throw new Error('Address not found.');
    }

    const updateData = {};
    const allowedFields = ['name', 'phoneNumber', 'street', 'city', 'state', 'postalCode', 'country'];
    
    for (const field of allowedFields) {
      if (addressData[field] !== undefined) {
        updateData[field] = addressData[field].trim();
      }
    }

    await db.collection('Users').doc(uid).collection('Addresses').doc(addressId).update(updateData);

    // Fetch updated address
    const updatedDoc = await db.collection('Users').doc(uid).collection('Addresses').doc(addressId).get();

    return {
      success: true,
      message: 'Address updated successfully',
      data: {
        id: addressId,
        ...updatedDoc.data(),
        createdAt: updatedDoc.data().createdAt?.toDate?.() || new Date(),
      }
    };

  } catch (error) {
    logger.error('Error updating address:', error);
    throw new Error(`Failed to update address: ${error.message}`);
  }
});

// Delete address
exports.deleteAddress = onCall(async (request) => {
  const { uid, addressId } = request.data;
  const authContext = request.auth;

  // Authentication check
  if (!authContext || !authContext.token) {
    throw new Error('Authentication required.');
  }

  // Authorization check - user can only delete their own addresses
  if (authContext.uid !== uid) {
    throw new Error('Access denied. You can only delete your own addresses.');
  }

  // Input validation
  if (!addressId || typeof addressId !== 'string') {
    throw new Error('Invalid address ID provided.');
  }

  try {
    const db = getFirestore();
    
    // Check if address exists
    const addressDoc = await db.collection('Users').doc(uid).collection('Addresses').doc(addressId).get();
    if (!addressDoc.exists) {
      throw new Error('Address not found.');
    }

    const addressData = addressDoc.data();

    // Delete the address
    await db.collection('Users').doc(uid).collection('Addresses').doc(addressId).delete();

    // If this was the default address, make another address the default
    if (addressData.selectedAddress) {
      const remainingAddresses = await db.collection('Users').doc(uid).collection('Addresses').get();
      if (!remainingAddresses.empty) {
        const firstAddress = remainingAddresses.docs[0];
        await firstAddress.ref.update({ selectedAddress: true });
      }
    }

    return {
      success: true,
      message: 'Address deleted successfully',
    };

  } catch (error) {
    logger.error('Error deleting address:', error);
    throw new Error(`Failed to delete address: ${error.message}`);
  }
});

// Set default address
exports.setDefaultAddress = onCall(async (request) => {
  const { uid, addressId } = request.data;
  const authContext = request.auth;

  // Authentication check
  if (!authContext || !authContext.token) {
    throw new Error('Authentication required.');
  }

  // Authorization check - user can only set default for their own addresses
  if (authContext.uid !== uid) {
    throw new Error('Access denied. You can only set default for your own addresses.');
  }

  // Input validation
  if (!addressId || typeof addressId !== 'string') {
    throw new Error('Invalid address ID provided.');
  }

  try {
    const db = getFirestore();
    
    // Check if address exists
    const addressDoc = await db.collection('Users').doc(uid).collection('Addresses').doc(addressId).get();
    if (!addressDoc.exists) {
      throw new Error('Address not found.');
    }

    // Remove default from all addresses
    const allAddresses = await db.collection('Users').doc(uid).collection('Addresses').get();
    const batch = db.batch();
    
    allAddresses.docs.forEach(doc => {
      batch.update(doc.ref, { selectedAddress: false });
    });

    // Set the specified address as default
    batch.update(db.collection('Users').doc(uid).collection('Addresses').doc(addressId), { 
      selectedAddress: true 
    });

    await batch.commit();

    return {
      success: true,
      message: 'Default address updated successfully',
    };

  } catch (error) {
    logger.error('Error setting default address:', error);
    throw new Error(`Failed to set default address: ${error.message}`);
  }
});
