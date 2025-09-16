const functions = require("firebase-functions");
const admin = require("firebase-admin");

// Initialize Firebase Admin SDK
admin.initializeApp();

// Import functions
const { addAdminRole } = require("./authentication/set_admin");
const { registerUser } = require("./authentication/register_auth_user");
const { deleteUserByEmail } = require("./authentication/delete_auth_user");
const { loginUser } = require("./authentication/login_auth_user");
const { sendPasswordResetEmail, confirmPasswordReset } = require("./authentication/password_reset");

// Import notification functions
const { sendNotifications } = require('./notifications/order_notifications');

// Import stats functions from different modules
const updateOrderStats = require('./stats/orders_stats');
//const updateProductStats = require('./stats/products_stats');
//const updateRetailerStats  = require('./stats/retailers_stats');
//const updateUserStats  = require('./stats/users_stats');
//const updateCategoryStats  = require('./stats/categories_stats');
//const updateBrandStats = require('./stats/brands_stats');

// Import SMS handlers
const { sendOtpHandler } = require("./sms_authentication/send_otp");
const { verifyOtpHandler } = require("./sms_authentication/verify_otp");

// Import categories API functions
const {
  getAllCategories,
  getCategoryById,
  searchCategories,
  createCategory,
  updateCategory,
  deleteCategory
} = require('./categories/categories_api');

// Export notification functions

// Group under namespace
exports.authentication = { 
  addAdminRole, 
  registerUser, 
  deleteUserByEmail,
  loginUser,
  sendPasswordResetEmail,
  confirmPasswordReset
};

// Export notification functions
exports.sendNotification = sendNotifications;

// Export all the functions
exports.updateOrderStats = updateOrderStats;
//exports.CategoryStats = updateCategoryStats;
//exports.updateProductStats = updateProductStats;
//exports.updateRetailerStats = updateRetailerStats;
//exports.updateUserStats = updateUserStats;
//exports.updateBrandStats = updateBrandStats;

// Export SMS functions
exports.infoBip = {sendOtpHandler, verifyOtpHandler};

// Export Categories API functions
exports.categories = {
  getAllCategories,
  getCategoryById,
  searchCategories,
  createCategory,
  updateCategory,
  deleteCategory
};

// Import user management functions
const {
  getUserProfile,
  updateUserProfile,
  deleteUserAccount,
  getUserStats
} = require('./user/user_profile_api');

// Import address management functions
const {
  getUserAddresses,
  addAddress,
  updateAddress,
  deleteAddress,
  setDefaultAddress
} = require('./user/address_api');

// Import products functions
const {
  getAllProducts: getAllProductsAPI,
  getProductById: getProductByIdAPI,
  searchProducts,
  getFeaturedProducts,
  getProductsByCategory,
  getProductsByBrand
} = require('./products/products_api');

// Import cart functions
const {
  getUserCart,
  addToCart,
  updateCartItemQuantity,
  removeFromCart,
  clearCart
} = require('./cart/cart_api');

// Import orders functions
const {
  getUserOrders,
  getOrderById,
  createOrder,
  cancelOrder,
  trackOrder
} = require('./orders/orders_api');

// Export user management functions
exports.user = {
  getUserProfile,
  updateUserProfile,
  deleteUserAccount,
  getUserStats
};

// Export address management functions
exports.address = {
  getUserAddresses,
  addAddress,
  updateAddress,
  deleteAddress,
  setDefaultAddress
};

// Export products functions
exports.products = {
  getAllProducts: getAllProductsAPI,
  getProductById: getProductByIdAPI,
  searchProducts,
  getFeaturedProducts,
  getProductsByCategory,
  getProductsByBrand
};

// Export cart functions
exports.cart = {
  getUserCart,
  addToCart,
  updateCartItemQuantity,
  removeFromCart,
  clearCart
};

// Export orders functions
exports.orders = {
  getUserOrders,
  getOrderById,
  createOrder,
  cancelOrder,
  trackOrder
};