const { onCall } = require('firebase-functions/v2/https');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore } = require('firebase-admin/firestore');
const logger = require('firebase-functions/logger');

// Get user orders
exports.getUserOrders = onCall(async (request) => {
  const { uid, page = 1, limit = 10 } = request.data;
  const authContext = request.auth;

  // Authentication check
  if (!authContext || !authContext.token) {
    throw new Error('Authentication required.');
  }

  // Authorization check - user can only access their own orders
  if (authContext.uid !== uid) {
    throw new Error('Access denied. You can only access your own orders.');
  }

  try {
    const db = getFirestore();
    const offset = (page - 1) * limit;

    const ordersSnapshot = await db.collection('Orders')
      .where('userId', '==', uid)
      .orderBy('createdAt', 'desc')
      .limit(limit)
      .offset(offset)
      .get();

    const orders = ordersSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
      orderDate: doc.data().orderDate?.toDate?.() || new Date(),
      createdAt: doc.data().createdAt?.toDate?.() || new Date(),
      updatedAt: doc.data().updatedAt?.toDate?.() || new Date(),
    }));

    return {
      success: true,
      data: orders,
      pagination: {
        page: page,
        limit: limit,
        total: orders.length,
        hasMore: orders.length === limit
      }
    };

  } catch (error) {
    logger.error('Error fetching user orders:', error);
    throw new Error(`Failed to fetch orders: ${error.message}`);
  }
});

// Get order by ID
exports.getOrderById = onCall(async (request) => {
  const { uid, orderId } = request.data;
  const authContext = request.auth;

  // Authentication check
  if (!authContext || !authContext.token) {
    throw new Error('Authentication required.');
  }

  // Authorization check - user can only access their own orders
  if (authContext.uid !== uid) {
    throw new Error('Access denied. You can only access your own orders.');
  }

  if (!orderId || typeof orderId !== 'string') {
    throw new Error('Order ID is required.');
  }

  try {
    const db = getFirestore();
    const orderDoc = await db.collection('Orders').doc(orderId).get();

    if (!orderDoc.exists) {
      throw new Error('Order not found.');
    }

    const orderData = orderDoc.data();

    // Verify the order belongs to the user
    if (orderData.userId !== uid) {
      throw new Error('Access denied. This order does not belong to you.');
    }

    return {
      success: true,
      data: {
        id: orderId,
        ...orderData,
        orderDate: orderData.orderDate?.toDate?.() || new Date(),
        createdAt: orderData.createdAt?.toDate?.() || new Date(),
        updatedAt: orderData.updatedAt?.toDate?.() || new Date(),
      }
    };

  } catch (error) {
    logger.error('Error fetching order:', error);
    throw new Error(`Failed to fetch order: ${error.message}`);
  }
});

// Create new order
exports.createOrder = onCall(async (request) => {
  const { uid, orderData } = request.data;
  const authContext = request.auth;

  // Authentication check
  if (!authContext || !authContext.token) {
    throw new Error('Authentication required.');
  }

  // Authorization check - user can only create orders for themselves
  if (authContext.uid !== uid) {
    throw new Error('Access denied. You can only create orders for yourself.');
  }

  // Input validation
  if (!orderData || typeof orderData !== 'object') {
    throw new Error('Order data is required.');
  }

  const requiredFields = ['products', 'shippingAddress', 'paymentMethod'];
  for (const field of requiredFields) {
    if (!orderData[field]) {
      throw new Error(`Missing required field: ${field}`);
    }
  }

  try {
    const db = getFirestore();

    // Get user cart
    const cartDoc = await db.collection('Carts').doc(uid).get();
    if (!cartDoc.exists) {
      throw new Error('Cart is empty. Please add items to your cart first.');
    }

    const cartData = cartDoc.data();
    if (!cartData.items || cartData.items.length === 0) {
      throw new Error('Cart is empty. Please add items to your cart first.');
    }

    // Validate products and calculate totals
    let subtotal = 0;
    let totalItems = 0;
    const validatedProducts = [];

    for (const cartItem of cartData.items) {
      // Get product details
      const productDoc = await db.collection('Products').doc(cartItem.productId).get();
      if (!productDoc.exists) {
        throw new Error(`Product not found: ${cartItem.name}`);
      }

      const productData = productDoc.data();
      if (!productData.isActive) {
        throw new Error(`Product is not available: ${cartItem.name}`);
      }

      if (productData.stockQuantity < cartItem.quantity) {
        throw new Error(`Insufficient stock for: ${cartItem.name}`);
      }

      // Calculate item total
      const itemTotal = productData.price * cartItem.quantity;
      subtotal += itemTotal;
      totalItems += cartItem.quantity;

      validatedProducts.push({
        productId: cartItem.productId,
        name: cartItem.name,
        price: productData.price,
        quantity: cartItem.quantity,
        total: itemTotal,
        image: cartItem.image,
      });

      // Update product stock
      await db.collection('Products').doc(cartItem.productId).update({
        stockQuantity: productData.stockQuantity - cartItem.quantity,
        updatedAt: new Date(),
      });
    }

    // Calculate taxes and shipping
    const taxRate = 0.05; // 5% tax rate
    const taxAmount = subtotal * taxRate;
    const shippingAmount = subtotal > 100 ? 0 : 10; // Free shipping over $100
    const totalAmount = subtotal + taxAmount + shippingAmount;

    // Create order
    const newOrder = {
      userId: uid,
      products: validatedProducts,
      subtotal: subtotal,
      taxAmount: taxAmount,
      shippingAmount: shippingAmount,
      totalAmount: totalAmount,
      totalItems: totalItems,
      orderStatus: 'pending',
      paymentStatus: 'pending',
      paymentMethod: orderData.paymentMethod,
      shippingAddress: orderData.shippingAddress,
      billingAddress: orderData.billingAddress || orderData.shippingAddress,
      billingAddressSameAsShipping: !orderData.billingAddress,
      orderDate: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
      activities: [
        {
          status: 'pending',
          message: 'Order created successfully',
          timestamp: new Date(),
        }
      ],
    };

    const orderRef = await db.collection('Orders').add(newOrder);

    // Clear cart after successful order creation
    await db.collection('Carts').doc(uid).update({
      items: [],
      totalItems: 0,
      subtotal: 0,
      updatedAt: new Date(),
    });

    // Update user order count
    await db.collection('Users').doc(uid).update({
      orderCount: getFirestore.FieldValue.increment(1),
      updatedAt: new Date(),
    });

    return {
      success: true,
      message: 'Order created successfully',
      data: {
        id: orderRef.id,
        ...newOrder,
      }
    };

  } catch (error) {
    logger.error('Error creating order:', error);
    throw new Error(`Failed to create order: ${error.message}`);
  }
});

// Cancel order
exports.cancelOrder = onCall(async (request) => {
  const { uid, orderId, reason } = request.data;
  const authContext = request.auth;

  // Authentication check
  if (!authContext || !authContext.token) {
    throw new Error('Authentication required.');
  }

  // Authorization check - user can only cancel their own orders
  if (authContext.uid !== uid) {
    throw new Error('Access denied. You can only cancel your own orders.');
  }

  if (!orderId || typeof orderId !== 'string') {
    throw new Error('Order ID is required.');
  }

  try {
    const db = getFirestore();
    const orderDoc = await db.collection('Orders').doc(orderId).get();

    if (!orderDoc.exists) {
      throw new Error('Order not found.');
    }

    const orderData = orderDoc.data();

    // Verify the order belongs to the user
    if (orderData.userId !== uid) {
      throw new Error('Access denied. This order does not belong to you.');
    }

    // Check if order can be cancelled
    if (orderData.orderStatus === 'cancelled') {
      throw new Error('Order is already cancelled.');
    }

    if (orderData.orderStatus === 'delivered') {
      throw new Error('Cannot cancel delivered order.');
    }

    if (orderData.orderStatus === 'shipped') {
      throw new Error('Cannot cancel shipped order. Please contact support.');
    }

    // Update order status
    const updatedOrder = {
      orderStatus: 'cancelled',
      updatedAt: new Date(),
      activities: [
        ...orderData.activities,
        {
          status: 'cancelled',
          message: reason || 'Order cancelled by customer',
          timestamp: new Date(),
        }
      ],
    };

    await db.collection('Orders').doc(orderId).update(updatedOrder);

    // Restore product stock
    for (const product of orderData.products) {
      const productDoc = await db.collection('Products').doc(product.productId).get();
      if (productDoc.exists) {
        const productData = productDoc.data();
        await db.collection('Products').doc(product.productId).update({
          stockQuantity: productData.stockQuantity + product.quantity,
          updatedAt: new Date(),
        });
      }
    }

    return {
      success: true,
      message: 'Order cancelled successfully',
      data: {
        id: orderId,
        ...orderData,
        ...updatedOrder,
      }
    };

  } catch (error) {
    logger.error('Error cancelling order:', error);
    throw new Error(`Failed to cancel order: ${error.message}`);
  }
});

// Track order
exports.trackOrder = onCall(async (request) => {
  const { uid, orderId } = request.data;
  const authContext = request.auth;

  // Authentication check
  if (!authContext || !authContext.token) {
    throw new Error('Authentication required.');
  }

  // Authorization check - user can only track their own orders
  if (authContext.uid !== uid) {
    throw new Error('Access denied. You can only track your own orders.');
  }

  if (!orderId || typeof orderId !== 'string') {
    throw new Error('Order ID is required.');
  }

  try {
    const db = getFirestore();
    const orderDoc = await db.collection('Orders').doc(orderId).get();

    if (!orderDoc.exists) {
      throw new Error('Order not found.');
    }

    const orderData = orderDoc.data();

    // Verify the order belongs to the user
    if (orderData.userId !== uid) {
      throw new Error('Access denied. This order does not belong to you.');
    }

    return {
      success: true,
      data: {
        id: orderId,
        orderStatus: orderData.orderStatus,
        activities: orderData.activities || [],
        estimatedDelivery: orderData.estimatedDelivery,
        trackingNumber: orderData.trackingNumber,
        shippingInfo: orderData.shippingInfo,
      }
    };

  } catch (error) {
    logger.error('Error tracking order:', error);
    throw new Error(`Failed to track order: ${error.message}`);
  }
});
