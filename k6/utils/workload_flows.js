// ============================================================================
// 1. IMPORT MODULES & LOCAL UTILITIES
// ============================================================================
import http from 'k6/http';
import { check, sleep } from 'k6';
import { SharedArray } from 'k6/data';
import papaparse from './papaparse.js';

// ============================================================================
// 2. LOAD SPRINT 7 SYNTHETIC DATA INTO SHARED RAM (INIT STAGE)
// ============================================================================
const csvData = new SharedArray('customers_1k', function () {
  const rawCsv = open('../../data/medusa_synthetic_customers_1k.csv');
  return papaparse.parse(rawCsv, { header: true, skipEmptyLines: true }).data.filter(row => row.email);
});

// ============================================================================
// 3. ENVIRONMENT VARIABLES & SAFE HEADERS (CI/CD SECURITY COMPLIANT)
// ============================================================================
const BASE_URL = `${__ENV.MEDUSA_BACKEND_URL}/store` || 'https://atqaa-medusa-store.onrender.com/store';

const PUBLISHABLE_KEY = __ENV.MEDUSA_PUBLISHABLE_KEY || '';

const requestHeaders = {
  'Content-Type': 'application/json',
};

if (PUBLISHABLE_KEY) {
  requestHeaders['x-publishable-api-key'] = PUBLISHABLE_KEY;
}

const params = {
  headers: requestHeaders,
};

// Sample keywords for product search testing
const SEARCH_KEYWORDS = ['shirt', 'pants', 'sweatshirt', 'shorts', 'bag', 'tab', 'digital'];

// ============================================================================
// 4. FLOW A (80% TRAFFIC): PRODUCT BROWSING & SEARCH (READ-HEAVY)
// ============================================================================
export function browseAndSearchFlow() {
  // Step 1: Browse main product catalog
  const resCatalog = http.get(`${BASE_URL}/products?fields=*variants`, params);
  check(resCatalog, {
    '[80% Shopper] GET /products is 200': (r) => r.status === 200,
  });

  // Pause 1s to simulate user scanning the catalog
  sleep(1);

  // Step 2: Search products by a random keyword
  const keyword = SEARCH_KEYWORDS[Math.floor(Math.random() * SEARCH_KEYWORDS.length)];
  const resSearch = http.get(`${BASE_URL}/products?q=${keyword}`, params);
  check(resSearch, {
    '[80% Shopper] GET /products?q= search is 200': (r) => r.status === 200,
  });

  // Pause 2s before leaving or starting another search
  sleep(2);
}

// ============================================================================
// 5. FLOW B (20% TRAFFIC): CART CREATION & CHECKOUT PREP (WRITE-HEAVY)
// ============================================================================
export function activeBuyerFlow() {
  // Pick a random synthetic customer from Sprint 7 CSV
  const customer = csvData[Math.floor(Math.random() * csvData.length)];

  // Step 1: Browse products and safely extract a valid variant_id (Medusa v2 standard)
  const resProducts = http.get(`${BASE_URL}/products?fields=*variants`, params);
  check(resProducts, {
    '[20% Buyer] GET /products is 200': (r) => r.status === 200,
  });

  let variantId = null;
  if (resProducts.status === 200) {
    const products = resProducts.json().products;
    if (products && products.length > 0 && products[0].variants?.length > 0) {
      variantId = products[0].variants[0].id;
    }
  }

  // Step 2: Create a shopping cart with synthetic customer shipping address
  const cartPayload = JSON.stringify({
    email: customer.email,
    shipping_address: {
      first_name: customer.first_name,
      last_name: customer.last_name,
      address_1: customer.address_1,
      postal_code: customer.postal_code,
      country_code: customer.country_code || 'us',
    },
  });

  const resCart = http.post(`${BASE_URL}/carts`, cartPayload, params);
  check(resCart, {
    '[20% Buyer] POST /carts is 200/201': (r) => r.status === 200 || r.status === 201,
  });

  // Step 3: Add 1 product item to the created cart
  if ((resCart.status === 200 || resCart.status === 201) && variantId) {
    const cartId = resCart.json().cart.id;
    const itemPayload = JSON.stringify({
      variant_id: variantId,
      quantity: 1,
    });

    const resItem = http.post(`${BASE_URL}/carts/${cartId}/line-items`, itemPayload, params);
    check(resItem, {
      '[20% Buyer] POST /line-items is 200/201': (r) => r.status === 200 || r.status === 201,
    });
  }

  // Pause 1s to simulate user think time
  sleep(1);
}