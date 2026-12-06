// ============================================================================
// 1. IMPORT REPORTER & SHARED WORKLOAD FLOWS
// ============================================================================
import { htmlReport } from '../utils/k6-reporter.js';
import { browseAndSearchFlow, activeBuyerFlow } from '../utils/workload_flows.js';

// Export functions so k6 scenario executors can invoke them by name
export { browseAndSearchFlow, activeBuyerFlow };

// ============================================================================
// 2. CONFIGURE 80/20 WORKLOAD SCENARIOS & SLA QUALITY GATES
// ============================================================================
export const options = {
  scenarios: {
    // SCENARIO A: 80% Window Shoppers (Read-Heavy: Max 16 out of 20 VUs)
    window_shoppers_80_percent: {
      executor: 'ramping-vus',
      exec: 'browseAndSearchFlow',
      startVUs: 1,
      stages: [
        { duration: '30s', target: 8 },  // Warm-up (80% of 10 VUs)
        { duration: '2m', target: 16 },  // Peak load (80% of 20 VUs)
        { duration: '30s', target: 0 },  // Ramp-down
      ],
    },

    // SCENARIO B: 20% Active Buyers (Write-Heavy: Max 4 out of 20 VUs)
    active_buyers_20_percent: {
      executor: 'ramping-vus',
      exec: 'activeBuyerFlow',
      startVUs: 1,
      stages: [
        { duration: '30s', target: 2 },  // Warm-up (20% of 10 VUs)
        { duration: '2m', target: 4 },   // Peak load (20% of 20 VUs)
        { duration: '30s', target: 0 },  // Ramp-down
      ],
    },
  },

  // SLA Thresholds tailored for Free Tier Cloud Hosting
  thresholds: {
    http_req_duration: ['p(95)<1500'], // 95% of requests complete under 1.5s
    http_req_failed: ['rate<0.05'],    // Error rate below 5%
  },
};

// ============================================================================
// 3. EXPORT HTML SUMMARY REPORT
// ============================================================================
export function handleSummary(data) {
  return {
    'k6/reports/5_workload_80_20_report.html': htmlReport(data),
  };
}