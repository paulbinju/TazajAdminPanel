const { onCall } = require('firebase-functions/v2/https');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore } = require('firebase-admin/firestore');
const logger = require('firebase-functions/logger');

// Get user cart
exports.getUserCart = onCall(async (request) => {
  const { uid } = request.data;
  const authContext = request.auth;

  // Authentication check
  if (!authContext || !authContext.token) {
    throw new Error('Authentication required.');
  }

  // Authorization check - user can only access their own cart
  if (authContext.uid !== uid) {
    throw new Error('Access denied. You can only access your own cart.');
  }

  try {
    const db = getFirestore();
    const cartDoc = await db.collection('Carts').doc(uid).get();

    if (!cartDoc.exists) {
      // Create empty cart if it doesn't exist
      const emptyCart = {
        userId: uid,
        items: [],
        totalItems: 0,
        subtotal: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      await db.collection('Carts').doc(uid).set(emptyCart);

      return {
        success: true,
        data: emptyCart
      };
    }

    const cartData = cartDoc.data();

    // Calculate totals
    let totalItems = 0;
    let subtotal = 0;

    if (cartData.items && cartData.items.length > 0) {
      for (const item of cartData.items) {
        totalItems += item.quantity;
        subtotal += (item.price * item.quantity);
      }
    }

    // Update cart totals
    await db.collection('Carts').doc(uid).update({
      totalItems: totalItems,
      subtotal: subtotal,
      updatedAt: new Date(),
    });

    return {
      success: true,
      data: {
        ...cartData,
        totalItems: totalItems,
        subtotal: subtotal,
        updatedAt: new Date(),
      }
    };

  } catch (error) {
    logger.error('Error fetching user cart:', error);
    throw new Error(`Failed to fetch cart: ${error.message}`);
  }
});

// Add item to cart
exports.addToCart = onCall(async (request) => {
  const { uid, productId, quantity = 1 } = request.data;
  const authContext = request.auth;

  // Authentication check
  if (!authContext || !authContext.token) {
    throw new Error('Authentication required.');
  }

  // Authorization check - user can only modify their own cart
  if (authContext.uid !== uid) {
    throw new Error('Access denied. You can only modify your own cart.');
  }

  // Input validation
  if (!productId || typeof productId !== 'string') {
    throw new Error('Product ID is required.');
  }

  if (!quantity || quantity < 1) {
    throw new Error('Quantity must be at least 1.');
  }

  try {
    const db = getFirestore();

    // Get product details
    const productDoc = await db.collection('Products').doc(productId).get();
    if (!productDoc.exists) {
      throw new Error('Product not found.');
    }

    const productData = productDoc.data();
    if (!productData.isActive) {
      throw new Error('Product is not available.');
    }

    if (productData.stockQuantity < quantity) {
      throw new Error('Insufficient stock available.');
    }

    // Get current cart
    const cartDoc = await db.collection('Carts').doc(uid).get();
    let cartData = { items: [] };

    if (cartDoc.exists) {
      cartData = cartDoc.data();
    }

    // Check if product already exists in cart
    const existingItemIndex = cartData.items.findIndex(item => item.productId === productId);

    if (existingItemIndex !== -1) {
      // Update existing item quantity
      cartData.items[existingItemIndex].quantity += quantity;
    } else {
      // Add new item
      cartData.items.push({
        productId: productId,
        name: productData.name,
        price: productData.price,
        image: productData.images?.[0] || '',
        quantity: quantity,
        addedAt: new Date(),
      });
    }

    // Calculate totals
    let totalItems = 0;
    let subtotal = 0;

    for (const item of cartData.items) {
      totalItems += item.quantity;
      subtotal += (item.price * item.quantity);
    }

    // Update cart
    const updatedCart = {
      userId: uid,
      items: cartData.items,
      totalItems: totalItems,
      subtotal: subtotal,
      updatedAt: new Date(),
    };

    if (!cartDoc.exists) {
      updatedCart.createdAt = new Date();
      await db.collection('Carts').doc(uid).set(updatedCart);
    } else {
      await db.collection('Carts').doc(uid).update(updatedCart);
    }

    return {
      success: true,
      message: 'Item added to cart successfully',
      data: updatedCart
    };

  } catch (error) {
    logger.error('Error adding item to cart:', error);
    throw new Error(`Failed to add item to cart: ${error.message}`);
  }
});

// Update cart item quantity
exports.updateCartItemQuantity = onCall(async (request) => {
  const { uid, productId, quantity } = request.data;
  const authContext = request.auth;

  // Authentication check
  if (!authContext || !authContext.token) {
    throw new Error('Authentication required.');
  }

  // Authorization check - user can only modify their own cart
  if (authContext.uid !== uid) {
    throw new Error('Access denied. You can only modify your own cart.');
  }

  // Input validation
  if (!productId || typeof productId !== 'string') {
    throw new Error('Product ID is required.');
  }

  if (quantity < 0) {
    throw new Error('Quantity cannot be negative.');
  }

  try {
    const db = getFirestore();

    // Get current cart
    const cartDoc = await db.collection('Carts').doc(uid).get();
    if (!cartDoc.exists) {
      throw new Error('Cart not found.');
    }

    const cartData = cartDoc.data();
    const itemIndex = cartData.items.findIndex(item => item.productId === productId);

    if (itemIndex === -1) {
      throw new Error('Item not found in cart.');
    }

    if (quantity === 0) {
      // Remove item from cart
      cartData.items.splice(itemIndex, 1);
    } else {
      // Update quantity
      cartData.items[itemIndex].quantity = quantity;
    }

    // Calculate totals
    let totalItems = 0;
    let subtotal = 0;

    for (const item of cartData.items) {
      totalItems += item.quantity;
      subtotal += (item.price * item.quantity);
    }

    // Update cart
    const updatedCart = {
      items: cartData.items,
      totalItems: totalItems,
      subtotal: subtotal,
      updatedAt: new Date(),
    };

    await db.collection('Carts').doc(uid).update(updatedCart);

    return {
      success: true,
      message: quantity === 0 ? 'Item removed from cart' : 'Cart updated successfully',
      data: {
        ...cartData,
        ...updatedCart,
      }
    };

  } catch (error) {
    logger.error('Error updating cart item:', error);
    throw new Error(`Failed to update cart: ${error.message}`);
  }
});

// Remove item from cart
exports.removeFromCart = onCall(async (request) => {
  const { uid, productId } = request.data;
  const authContext = request.auth;

  // Authentication check
  if (!authContext || !authContext.token) {
    throw new Error('Authentication required.');
  }

  // Authorization check - user can only modify their own cart
  if (authContext.uid !== uid) {
    throw new Error('Access denied. You can only modify your own cart.');
  }

  // Input validation
  if (!productId || typeof productId !== 'string') {
    throw new Error('Product ID is required.');
  }

  try {
    const db = getFirestore();

    // Get current cart
    const cartDoc = await db.collection('Carts').doc(uid).get();
    if (!cartDoc.exists) {
      throw new Error('Cart not found.');
    }

    const cartData = cartDoc.data();
    const itemIndex = cartData.items.findIndex(item => item.productId === productId);

    if (itemIndex === -1) {
      throw new Error('Item not found in cart.');
    }

    // Remove item
    cartData.items.splice(itemIndex, 1);

    // Calculate totals
    let totalItems = 0;
    let subtotal = 0;

    for (const item of cartData.items) {
      totalItems += item.quantity;
      subtotal += (item.price * item.quantity);
    }

    // Update cart
    const updatedCart = {
      items: cartData.items,
      totalItems: totalItems,
      subtotal: subtotal,
      updatedAt: new Date(),
    };

    await db.collection('Carts').doc(uid).update(updatedCart);

    return {
      success: true,
      message: 'Item removed from cart successfully',
      data: {
        ...cartData,
        ...updatedCart,
      }
    };

  } catch (error) {
    logger.error('Error removing item from cart:', error);
    throw new Error(`Failed to remove item from cart: ${error.message}`);
  }
});

// Clear cart
exports.clearCart = onCall(async (request) => {
  const { uid } = request.data;
  const authContext = request.auth;

  // Authentication check
  if (!authContext || !authContext.token) {
    throw new Error('Authentication required.');
  }

  // Authorization check - user can only modify their own cart
  if (authContext.uid !== uid) {
    throw new Error('Access denied. You can only modify your own cart.');
  }

  try {
    const db = getFirestore();

    // Clear cart
    const emptyCart = {
      userId: uid,
      items: [],
      totalItems: 0,
      subtotal: 0,
      updatedAt: new Date(),
    };

    await db.collection('Carts').doc(uid).update(emptyCart);

    return {
      success: true,
      message: 'Cart cleared successfully',
      data: emptyCart
    };

  } catch (error) {
    logger.error('Error clearing cart:', error);
    throw new Error(`Failed to clear cart: ${error.message}`);
  }
});
