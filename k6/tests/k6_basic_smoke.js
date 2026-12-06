// ============================================================================
// 1. IMPORT MODULES & EXTERNAL LIBRARIES
// ============================================================================
import http from 'k6/http';
import { check, sleep } from 'k6';
import { SharedArray } from 'k6/data';
import papaparse from '../utils/papaparse.js';
import { htmlReport } from '../utils/k6-reporter.js';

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

// ============================================================================
// 3. CONFIGURE TEST OPTIONS & SLA QUALITY GATES
// ============================================================================
export const options = {
  vus: 2,              // Simulate 2 concurrent Virtual Users (VUs)
  duration: '15s',     // Run the smoke test for a total duration of 15 seconds
  thresholds: {
    // Quality Gate: Ensure 0% HTTP request failures during the smoke test
    http_req_failed: ['rate==0'],
  },
};

// ============================================================================
// 4. MAIN VIRTUAL USER SCENARIO (VU EXECUTION STAGE)
// ============================================================================
export default function () {
  // Pick a random customer record from the loaded CSV dataset
  const customer = csvData[Math.floor(Math.random() * csvData.length)];

  // Step 1: Browse the product catalog
  const resProducts = http.get(`${BASE_URL}/products`);
  check(resProducts, {
    'GET /products status is 200': (r) => r.status === 200,
  });

  // Step 2: Fetch product variants to retrieve a valid variant_id
  const resVariants = http.get(`${BASE_URL}/product-variants`);
  check(resVariants, {
    'GET /product-variants status is 200': (r) => r.status === 200,
  });

  // Extract the first available variant ID safely
  let variantId = null;
  if (resVariants.status === 200 && resVariants.json().variants?.length > 0) {
    variantId = resVariants.json().variants[0].id;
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
  const params = { headers: { 'Content-Type': 'application/json' } };
  const resCart = http.post(`${BASE_URL}/carts`, cartPayload, params);

  // Verify that cart creation succeeded (HTTP 200 OK or 201 Created)
  check(resCart, {
    'POST /carts status is 200/201': (r) => r.status === 200 || r.status === 201,
  });

  if (resCart.status >= 400) {
    console.log(`Lỗi POST /carts - Status: ${resCart.status} - Body: ${resCart.body}`);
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
  }

  // Simulate user think time (pause 1 second before starting the next loop)
  sleep(1);
}

// ============================================================================
// 5. GENERATE HTML SUMMARY REPORT (TEARDOWN STAGE)
// ============================================================================
export function handleSummary(data) {
  return {
    // Export the visual test execution report to the reports/ directory
    'k6/reports/1_smoke_report.html': htmlReport(data),
  };
}
