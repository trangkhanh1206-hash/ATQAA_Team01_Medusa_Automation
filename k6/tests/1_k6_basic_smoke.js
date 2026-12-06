// ============================================================================
// IMPORT MODULES & EXTERNAL LIBRARIES
// ============================================================================
import { htmlReport } from '../utils/k6-reporter.js';
import { userFlow } from '../utils/scenario.js';

// ============================================================================
// CONFIGURE TEST OPTIONS & SLA QUALITY GATES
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
// MAIN VIRTUAL USER SCENARIO (VU EXECUTION STAGE)
// ============================================================================
export default function () { userFlow(); }

// ============================================================================
// GENERATE HTML SUMMARY REPORT (TEARDOWN STAGE)
// ============================================================================
export function handleSummary(data) {
  return {
    // Export the visual test execution report to the reports/ directory
    'k6/reports/1_smoke_report.html': htmlReport(data),
  };
}
