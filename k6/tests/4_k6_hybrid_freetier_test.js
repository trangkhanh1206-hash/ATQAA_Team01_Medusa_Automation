// ============================================================================
// 1. IMPORT REPORTER & SHARED FLOWS
// ============================================================================
import { htmlReport } from '../utils/k6-reporter.js';
import { apiShoppingFlow, frontendBrowserFlow } from '../utils/hybrid_flows.js';

// Export functions so k6 scenario executors can invoke them by name
export { apiShoppingFlow, frontendBrowserFlow };

// ============================================================================
// 2. CONFIGURE HYBRID SCENARIOS & SLA QUALITY GATES (FREE TIER OPTIMIZED)
// ============================================================================
export const options = {
  scenarios: {
    // Scenario 1: Lightweight Backend API Load (Max 8 VUs)
    api_background_load: {
      executor: 'ramping-vus',
      exec: 'apiShoppingFlow',
      startVUs: 1,
      stages: [
        { duration: '30s', target: 4 }, // Warm-up Render container
        { duration: '1m', target: 8 },  // Hold safe peak load
        { duration: '30s', target: 0 }, // Ramp-down
      ],
    },

    // Scenario 2: Real Browser UX Measurement (1 VU)
    browser_ux_check: {
      executor: 'constant-vus',
      exec: 'frontendBrowserFlow',
      vus: 1,
      duration: '2m',
      options: {
        browser: {
          type: 'chromium',
        },
      },
    },
  },

  thresholds: {
    // Backend API SLA thresholds
    http_req_duration: ['p(95)<1500'],
    http_req_failed: ['rate<0.05'],
    // Frontend Browser UX thresholds (Core Web Vitals)
    browser_web_vital_lcp: ['p(95)<4000'],
    browser_web_vital_fcp: ['p(95)<2500'],
  },
};

// ============================================================================
// 3. GENERATE HTML SUMMARY REPORT
// ============================================================================
export function handleSummary(data) {
  return {
    'k6/reports/4_hybrid_freetier_report.html': htmlReport(data),
  };
}