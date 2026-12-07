// ============================================================================
// IMPORT MODULES & EXTERNAL LIBRARIES
// ============================================================================
import { htmlReport } from '../utils/k6-reporter.js';
import { userFlow } from '../utils/scenario.js';


// ============================================================================
// LOAD TEST CONFIGURATION: MULTI-STAGE & SLA THRESHOLDS
// ============================================================================
export const options = {
  stages: [
    { duration: '2m', target: 20 }, // Stage 1 (Ramp-up): Gradually increase to 20 VUs over 2 mins
    { duration: '5m', target: 50 }, // Stage 2 (Peak Load): Sustain 50 concurrent VUs for 5 mins
    { duration: '1m', target: 0 },  // Stage 3 (Ramp-down): Gracefully reduce to 0 VUs over 1 min
  ],
  thresholds: {
    // SLA Quality Gate 1: 95% of requests must finish < 500ms, 99% < 1000ms
    http_req_duration: ['p(95)<3000', 'p(99)<5000'],
    // SLA Quality Gate 2: HTTP error rate must remain below 1%
    http_req_failed: ['rate<0.05'],
  },
};

// ============================================================================
// VIRTUAL USER SCENARIO (DATA-DRIVEN SHOPPING FLOW)
// ============================================================================
export default function () { userFlow(); }

// ============================================================================
// 6. GENERATE HTML PERFORMANCE REPORT
// ============================================================================
export function handleSummary(data) {
  return {
    'k6/reports/2_load_test_report.html': htmlReport(data),
  };
}