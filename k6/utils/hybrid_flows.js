// ============================================================================
// 1. IMPORT MODULES & LOCAL UTILITIES
// ============================================================================
import http from 'k6/http';
import { check, sleep } from 'k6';
import { SharedArray } from 'k6/data';
import { browser } from 'k6/browser';
import papaparse from './papaparse.js';

// ============================================================================
// 2. LOAD SPRINT 7 SYNTHETIC DATA INTO SHARED RAM (INIT STAGE)
// ============================================================================
const csvData = new SharedArray('customers_1k', function () {
  // Relative path from k6/utils/ to root data/ folder
  const rawCsv = open('../../data/medusa_synthetic_customers_1k.csv');
  return papaparse.parse(rawCsv, { header: true, skipEmptyLines: true }).data.filter(row => row.email);
});

// ============================================================================
// 3. ENVIRONMENT VARIABLES & COMMON HEADERS
// ============================================================================
// Define the base URL for the Medusa.js Staging Storefront API
const API_BASE_URL = `${__ENV.MEDUSA_BACKEND_URL}/store` || 'https://atqaa-medusa-store.onrender.com/store';
const FRONTEND_URL = __ENV.MEDUSA_STOREFRONT_URL || 'https://atqaa-medusa-storefront.vercel.app';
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
// 4. EXPORTED FLOW A: BACKEND API SHOPPING JOURNEY
// ============================================================================
export function apiShoppingFlow() {
  const customer = csvData[Math.floor(Math.random() * csvData.length)];

  // Step 1: Browse product catalog
  const resProducts = http.get(`${API_BASE_URL}/products`, params);
  check(resProducts, {
    '[API] GET /products is 200': (r) => r.status === 200,
  });

  if (resProducts.status >= 400) {
    console.log(`Error GET /products - Status: ${resProducts.status} - Body: ${resProducts.body}`);
  } 

  // Extract a valid variant_id safely
  let variantId = null;
  if (resProducts.status === 200) {
    const products = resProducts.json().products;
    if (products && products.length > 0 && products[0].variants?.length > 0) {
      variantId = products[0].variants[0].id;
    }
  }

  // Pause 2s to avoid exhausting Render Free Tier RAM/CPU
  sleep(2);

  // Step 2: Create a shopping cart using Sprint 7 customer data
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

  const resCart = http.post(`${API_BASE_URL}/carts`, cartPayload, params);
  check(resCart, {
    '[API] POST /carts is 200/201': (r) => r.status === 200 || r.status === 201,
  });

  if (resCart.status >= 400) {
    console.log(`Error POST /carts - Status: ${resCart.status} - Body: ${resCart.body}`);
  } 

  // Step 3: Add 1 product item to the cart
  if ((resCart.status === 200 || resCart.status === 201) && variantId) {
    const cartId = resCart.json().cart.id;
    const itemPayload = JSON.stringify({
      variant_id: variantId,
      quantity: 1,
    });

    const resItem = http.post(`${API_BASE_URL}/carts/${cartId}/line-items`, itemPayload, params);
    check(resItem, {
      '[API] POST /line-items is 200/201': (r) => r.status === 200 || r.status === 201,
    });

    if (resItem.status >= 400) {
      console.log(`Error POST /cart item - Status: ${resItem.status} - Body: ${resItem.body}`);
    } 
  }

  sleep(2);
}

// ============================================================================
// 5. EXPORTED FLOW B: REAL BROWSER GUI EXPERIENCE (CHROMIUM)
// ============================================================================
export async function frontendBrowserFlow() {
  const page = await browser.newPage();

  try {
    // Navigate to Vercel Storefront homepage
    await page.goto(FRONTEND_URL, { waitUntil: 'domcontentloaded', timeout: 30000 });

    // Verify storefront UI rendered content
    const bodyText = await page.locator('body').textContent();
    check(bodyText, {
      '[GUI] Storefront rendered content': (text) => text && text.trim().length > 0,
    });

    // Simulate user viewing the page for 3 seconds
    await page.waitForTimeout(3000);
  } catch (err) {
    console.error(`[GUI] Browser navigation error: ${err.message}`);
  } finally {
    // Always close page to prevent memory leaks in Codespaces
    await page.close();
  }
}