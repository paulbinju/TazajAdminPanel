const { onCall } = require('firebase-functions/v2/https');
const { getFirestore } = require('firebase-admin/firestore');
const logger = require('firebase-functions/logger');

// Get all products with pagination and filters
exports.getAllProducts = onCall(async (request) => {
  const { 
    page = 1, 
    limit = 20, 
    categoryId, 
    brandId, 
    searchQuery, 
    minPrice, 
    maxPrice, 
    sortBy = 'createdAt', 
    sortOrder = 'desc' 
  } = request.data;

  try {
    const db = getFirestore();
    let query = db.collection('Products').where('isActive', '==', true);

    // Apply filters
    if (categoryId) {
      query = query.where('categoryId', '==', categoryId);
    }

    if (brandId) {
      query = query.where('brandId', '==', brandId);
    }

    if (minPrice !== undefined) {
      query = query.where('price', '>=', parseFloat(minPrice));
    }

    if (maxPrice !== undefined) {
      query = query.where('price', '<=', parseFloat(maxPrice));
    }

    // Apply sorting
    query = query.orderBy(sortBy, sortOrder);

    // Apply pagination
    const offset = (page - 1) * limit;
    query = query.limit(limit).offset(offset);

    const snapshot = await query.get();
    const products = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
      createdAt: doc.data().createdAt?.toDate?.() || new Date(),
      updatedAt: doc.data().updatedAt?.toDate?.() || new Date(),
    }));

    // Apply search filter if provided
    let filteredProducts = products;
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filteredProducts = products.filter(product => 
        product.name.toLowerCase().includes(query) ||
        product.description.toLowerCase().includes(query)
      );
    }

    return {
      success: true,
      data: filteredProducts,
      pagination: {
        page: page,
        limit: limit,
        total: filteredProducts.length,
        hasMore: filteredProducts.length === limit
      }
    };

  } catch (error) {
    logger.error('Error fetching products:', error);
    throw new Error(`Failed to fetch products: ${error.message}`);
  }
});

// Get product by ID
exports.getProductById = onCall(async (request) => {
  const { productId } = request.data;

  if (!productId || typeof productId !== 'string') {
    throw new Error('Invalid product ID provided.');
  }

  try {
    const db = getFirestore();
    const productDoc = await db.collection('Products').doc(productId).get();

    if (!productDoc.exists) {
      throw new Error('Product not found.');
    }

    const productData = productDoc.data();

    // Get related products (same category)
    const relatedProductsSnapshot = await db.collection('Products')
      .where('categoryId', '==', productData.categoryId)
      .where('isActive', '==', true)
      .where('id', '!=', productId)
      .limit(5)
      .get();

    const relatedProducts = relatedProductsSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
      createdAt: doc.data().createdAt?.toDate?.() || new Date(),
    }));

    return {
      success: true,
      data: {
        ...productData,
        id: productId,
        createdAt: productData.createdAt?.toDate?.() || new Date(),
        updatedAt: productData.updatedAt?.toDate?.() || new Date(),
        relatedProducts: relatedProducts
      }
    };

  } catch (error) {
    logger.error('Error fetching product:', error);
    throw new Error(`Failed to fetch product: ${error.message}`);
  }
});

// Search products
exports.searchProducts = onCall(async (request) => {
  const { query, limit = 10, categoryId } = request.data;

  if (!query || typeof query !== 'string') {
    throw new Error('Search query is required.');
  }

  try {
    const db = getFirestore();
    let productsQuery = db.collection('Products').where('isActive', '==', true);

    if (categoryId) {
      productsQuery = productsQuery.where('categoryId', '==', categoryId);
    }

    const snapshot = await productsQuery.get();
    const allProducts = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
      createdAt: doc.data().createdAt?.toDate?.() || new Date(),
    }));

    // Perform search
    const searchQuery = query.toLowerCase();
    const searchResults = allProducts.filter(product => 
      product.name.toLowerCase().includes(searchQuery) ||
      product.description.toLowerCase().includes(searchQuery) ||
      product.tags?.some(tag => tag.toLowerCase().includes(searchQuery))
    );

    // Sort by relevance (exact matches first)
    const sortedResults = searchResults.sort((a, b) => {
      const aExactMatch = a.name.toLowerCase() === searchQuery;
      const bExactMatch = b.name.toLowerCase() === searchQuery;
      
      if (aExactMatch && !bExactMatch) return -1;
      if (!aExactMatch && bExactMatch) return 1;
      
      return 0;
    });

    return {
      success: true,
      data: sortedResults.slice(0, limit),
      count: sortedResults.length,
      query: query
    };

  } catch (error) {
    logger.error('Error searching products:', error);
    throw new Error(`Failed to search products: ${error.message}`);
  }
});

// Get featured products
exports.getFeaturedProducts = onCall(async (request) => {
  const { limit = 10 } = request.data;

  try {
    const db = getFirestore();
    const snapshot = await db.collection('Products')
      .where('isActive', '==', true)
      .where('isFeatured', '==', true)
      .orderBy('createdAt', 'desc')
      .limit(limit)
      .get();

    const products = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
      createdAt: doc.data().createdAt?.toDate?.() || new Date(),
    }));

    return {
      success: true,
      data: products,
      count: products.length
    };

  } catch (error) {
    logger.error('Error fetching featured products:', error);
    throw new Error(`Failed to fetch featured products: ${error.message}`);
  }
});

// Get products by category
exports.getProductsByCategory = onCall(async (request) => {
  const { categoryId, page = 1, limit = 20 } = request.data;

  if (!categoryId || typeof categoryId !== 'string') {
    throw new Error('Category ID is required.');
  }

  try {
    const db = getFirestore();
    const offset = (page - 1) * limit;
    
    const snapshot = await db.collection('Products')
      .where('categoryId', '==', categoryId)
      .where('isActive', '==', true)
      .orderBy('createdAt', 'desc')
      .limit(limit)
      .offset(offset)
      .get();

    const products = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
      createdAt: doc.data().createdAt?.toDate?.() || new Date(),
    }));

    return {
      success: true,
      data: products,
      pagination: {
        page: page,
        limit: limit,
        total: products.length,
        hasMore: products.length === limit
      }
    };

  } catch (error) {
    logger.error('Error fetching products by category:', error);
    throw new Error(`Failed to fetch products by category: ${error.message}`);
  }
});

// Get products by brand
exports.getProductsByBrand = onCall(async (request) => {
  const { brandId, page = 1, limit = 20 } = request.data;

  if (!brandId || typeof brandId !== 'string') {
    throw new Error('Brand ID is required.');
  }

  try {
    const db = getFirestore();
    const offset = (page - 1) * limit;
    
    const snapshot = await db.collection('Products')
      .where('brandId', '==', brandId)
      .where('isActive', '==', true)
      .orderBy('createdAt', 'desc')
      .limit(limit)
      .offset(offset)
      .get();

    const products = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
      createdAt: doc.data().createdAt?.toDate?.() || new Date(),
    }));

    return {
      success: true,
      data: products,
      pagination: {
        page: page,
        limit: limit,
        total: products.length,
        hasMore: products.length === limit
      }
    };

  } catch (error) {
    logger.error('Error fetching products by brand:', error);
    throw new Error(`Failed to fetch products by brand: ${error.message}`);
  }
});
