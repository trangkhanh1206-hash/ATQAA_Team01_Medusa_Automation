// ============================================================================
// 1. IMPORT MODULES & EXTERNAL LIBRARIES
// ============================================================================
// Download two external support libraries directly from the internet: PapaParse (converts CSV text to objects) 
// and k6-reporter (draws HTML report interfaces)
import http from 'k6/http';
import papaparse from './papaparse.js';
// The `check` function is used to verify the returned result (similar to `assert` in unit tests), 
// while `sleep` allows the virtual user to rest between operations.
import { check, sleep } from 'k6';      
// Create shared memory areas among virtual users to save RAM
import { SharedArray } from 'k6/data'; 

// ============================================================================
// 2. LOAD TEST DATA INTO SHARED MEMORY (INIT STAGE)
// ============================================================================
// Load 1,000+ synthetic customer records from Sprint 7 CSV file once into RAM
const csvData = new SharedArray('customers_1k', function () {
  // Read the raw CSV file using a relative path from the k6/ folder
  const rawCsv = open('../../data/medusa_synthetic_customers_1k.csv');
  // Parse CSV into an array of JSON objects and filter out empty rows
  return papaparse.parse(rawCsv, { header: true }).data.filter(row => row.email);
});

// Define the base URL for the Medusa.js Staging Storefront API
const BASE_URL = `${__ENV.MEDUSA_BACKEND_URL}/store` || 'https://atqaa-medusa-store.onrender.com/store';
const PUBLISHABLE_KEY = __ENV.MEDUSA_PUBLISHABLE_KEY || '';

if (!PUBLISHABLE_KEY) {
  console.warn('[WARNING] MEDUSA_PUBLISHABLE_KEY is missing! Requests may fail with HTTP 400.');
}

// 2. Tạo object headers động: chỉ gắn key nếu biến môi trường có giá trị
const requestHeaders = {
  'Content-Type': 'application/json',
};

if (PUBLISHABLE_KEY) {
  requestHeaders['x-publishable-api-key'] = PUBLISHABLE_KEY;
}

const params = {
  headers: requestHeaders,
};

// ============================================================================
// 4. MAIN VIRTUAL USER SCENARIO (VU EXECUTION STAGE)
// ============================================================================
// Output the userFlow function so that the four test files can call it
export function userFlow() {
  const customer = csvData[Math.floor(Math.random() * csvData.length)];

  // Step 1: Browse the product catalog
  const resProducts = http.get(`${BASE_URL}/products`, params);
  check(resProducts, {
    'GET /products status is 200': (r) => r.status === 200,
  });

  if (resProducts.status >= 400) {
    console.log(`Error GET /products - Status: ${resProducts.status} - Body: ${resProducts.body}`);
  } 

  // Step 2: Extract a valid variant_id safely
  let variantId = null;
  if (resProducts.status === 200) {
    const products = resProducts.json().products;
    if (products && products.length > 0 && products[0].variants?.length > 0) {
      variantId = products[0].variants[0].id;
    }
  }

  // Step 3: Create a new shopping cart with the synthetic customer's details
  const cartPayload = JSON.stringify({
    email: customer.email,
    shipping_address: {
      first_name: customer.first_name,
      last_name: customer.last_name,
      address_1: customer.address_1,
      postal_code: customer.postal_code,
      country_code: customer.country_code || 'vn',
    },
  });

  // Set HTTP headers to indicate JSON payload
  const resCart = http.post(`${BASE_URL}/carts`, cartPayload, params);

  // Verify that cart creation succeeded (HTTP 200 OK or 201 Created)
  check(resCart, {
    'POST /carts status is 200/201': (r) => r.status === 200 || r.status === 201,
  });

  if (resCart.status >= 400) {
    console.log(`Error POST /carts - Status: ${resCart.status} - Body: ${resCart.body}`);
  } 

  // Step 4: Add a product item to the newly created cart
  if ((resCart.status === 200 || resCart.status === 201) && variantId) {
    const cartId = resCart.json().cart.id;
    const itemPayload = JSON.stringify({
      variant_id: variantId,
      quantity: 1,
    });

    const resItem = http.post(`${BASE_URL}/carts/${cartId}/line-items`, itemPayload, params);
    check(resItem, {
      'POST /line-items status is 200/201': (r) => r.status === 200 || r.status === 201,
    });

    if (resItem.status >= 400) {
      console.log(`Error POST /cart item - Status: ${resItem.status} - Body: ${resItem.body}`);
    } 
  }

  // Simulate user think time (pause 1 second before starting the next loop)
  sleep(1);
}