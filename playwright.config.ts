import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './playwright/tests',
  timeout: 60 * 1000,
  expect: {
    timeout: 20000,
  },
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  /* Tự động chạy lại 1 lần trên CI nếu gặp độ trễ mạng và kích hoạt ghi Trace */
  retries: process.env.CI ? 1 : 0,
  reporter: [
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['list']
  ],
  use: {
    /* Ưu tiên lấy URL từ GitHub Actions Secret, dùng link mặc định khi chạy local */
    baseURL: process.env.MEDUSA_STOREFRONT_URL || 'https://atqaa-medusa-storefront.vercel.app',
    actionTimeout: 30 * 1000,
    navigationTimeout: 45 * 1000,
    headless: true,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },
  ],
});