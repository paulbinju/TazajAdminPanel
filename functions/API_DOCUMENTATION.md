# Categories API Documentation

This document describes the REST API endpoints for managing categories in the Tazaj Admin Panel.

## Base URL
After deployment, the base URL will be:
```
https://us-central1-tazaj-f2cf6.cloudfunctions.net/categories
```

## Authentication
Currently, these endpoints are public. For production use, consider adding authentication middleware.

## Endpoints

### 1. Get All Categories
**GET** `/getAllCategories`

Returns all categories ordered by creation date (newest first).

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "category_id",
      "name": "Electronics",
      "description": "Electronic devices and accessories",
      "isActive": true,
      "createdAt": "2024-01-01T00:00:00.000Z",
      "updatedAt": "2024-01-01T00:00:00.000Z"
    }
  ],
  "count": 1
}
```

### 2. Get Category by ID
**GET** `/getCategoryById/{categoryId}`

Returns a specific category by its ID.

**Parameters:**
- `categoryId` (path parameter): The ID of the category

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "category_id",
    "name": "Electronics",
    "description": "Electronic devices and accessories",
    "isActive": true,
    "createdAt": "2024-01-01T00:00:00.000Z",
    "updatedAt": "2024-01-01T00:00:00.000Z"
  }
}
```

### 3. Search Categories
**GET** `/searchCategories?q={query}&limit={limit}`

Search categories by name (case-insensitive).

**Query Parameters:**
- `q` (required): Search query
- `limit` (optional): Maximum number of results (default: 5)

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "category_id",
      "name": "Electronics",
      "description": "Electronic devices and accessories",
      "isActive": true,
      "createdAt": "2024-01-01T00:00:00.000Z",
      "updatedAt": "2024-01-01T00:00:00.000Z"
    }
  ],
  "count": 1,
  "query": "electronics"
}
```

### 4. Create Category
**POST** `/createCategory`

Create a new category.

**Request Body:**
```json
{
  "name": "New Category",
  "description": "Category description",
  "isActive": true
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "new_category_id",
    "name": "New Category",
    "description": "Category description",
    "isActive": true,
    "createdAt": "2024-01-01T00:00:00.000Z",
    "updatedAt": "2024-01-01T00:00:00.000Z"
  },
  "message": "Category created successfully"
}
```

### 5. Update Category
**PUT** `/updateCategory/{categoryId}`

Update an existing category.

**Parameters:**
- `categoryId` (path parameter): The ID of the category to update

**Request Body:**
```json
{
  "name": "Updated Category Name",
  "description": "Updated description",
  "isActive": false
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "category_id",
    "name": "Updated Category Name",
    "description": "Updated description",
    "isActive": false,
    "createdAt": "2024-01-01T00:00:00.000Z",
    "updatedAt": "2024-01-01T00:00:00.000Z"
  },
  "message": "Category updated successfully"
}
```

### 6. Delete Category
**DELETE** `/deleteCategory/{categoryId}`

Delete a category.

**Parameters:**
- `categoryId` (path parameter): The ID of the category to delete

**Response:**
```json
{
  "success": true,
  "message": "Category deleted successfully"
}
```

## Error Responses

All endpoints return consistent error responses:

```json
{
  "success": false,
  "error": "Error type",
  "message": "Detailed error message"
}
```

Common HTTP status codes:
- `200`: Success
- `201`: Created
- `400`: Bad Request
- `404`: Not Found
- `405`: Method Not Allowed
- `500`: Internal Server Error

## Example Usage

### JavaScript/Fetch
```javascript
// Get all categories
const response = await fetch('https://us-central1-tazaj-f2cf6.cloudfunctions.net/categories-getAllCategories');
const data = await response.json();
console.log(data);

// Create a new category
const createResponse = await fetch('https://us-central1-tazaj-f2cf6.cloudfunctions.net/categories-createCategory', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    name: 'New Category',
    description: 'Category description',
    isActive: true
  })
});
const createData = await createResponse.json();
console.log(createData);
```

### cURL
```bash
# Get all categories
curl -X GET https://us-central1-tazaj-f2cf6.cloudfunctions.net/categories-getAllCategories

# Create a category
curl -X POST https://us-central1-tazaj-f2cf6.cloudfunctions.net/categories-createCategory \
  -H "Content-Type: application/json" \
  -d '{"name": "New Category", "description": "Category description", "isActive": true}'
```

## Deployment

To deploy these functions:

1. Navigate to the functions directory:
   ```bash
   cd functions
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Deploy to Firebase:
   ```bash
   firebase deploy --only functions
   ```

The functions will be available at the URLs shown in the deployment output.
