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
    { duration: '1m', target: 30 },     // Stage 1 (Ramp-up): Gradually increase to 30 VUs over 2 mins
    { duration: '2m', target: 60 },     // Stage 2: Beyond normal peak load (60 VUs)
    { duration: '2m', target: 100 },    // Stage 3: Extreme stress load to find Breakpoint (100 VUs)
    { duration: '1m', target: 0 },      // Stage 4: Recovery & ramp-down phase (0 VUs)
  ],
  thresholds: {
    // SLA Quality Gate 1: Track when latency exceeds 2 seconds or error rate exceeds 5% (Breakpoint indicators)
    http_req_duration: ['p(95)<2000'],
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
    'k6/reports/3_stress_test_report.html': htmlReport(data),
  };
}