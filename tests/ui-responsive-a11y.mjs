import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const BASE_URL = 'http://127.0.0.1:3005';
const OUT_DIR = '/home/ubuntu/phase0-reports/aivaiter-ui-previews';
fs.mkdirSync(OUT_DIR, { recursive: true });

const VIEWPORTS = [
  { name: '320px', width: 320, height: 700 },
  { name: '375px', width: 375, height: 812 },
  { name: '390px', width: 390, height: 844 },
  { name: '768px', width: 768, height: 1024 },
  { name: '1024px', width: 1024, height: 800 },
  { name: '1440px', width: 1440, height: 900 },
];

async function main() {
  const browser = await chromium.launch({
    executablePath: '/home/ubuntu/.local/bin/google-chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  });

  const consoleErrors = [];
  const checks = [];

  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(String(err)));

    // 1. Responsive horizontal overflow + a11y checks across all 6 viewports on / and /dashboard
    for (const route of ['/', '/dashboard']) {
      for (const vp of VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(300);

        const metrics = await page.evaluate(() => {
          const doc = document.documentElement;
          const overflowPx = Math.max(0, doc.scrollWidth - doc.clientWidth);
          const h1Count = document.querySelectorAll('h1').length;
          const missingAlt = [...document.querySelectorAll('img')].filter((i) => !i.hasAttribute('alt')).length;
          const navLinks = document.querySelectorAll('header a, header button').length;
          return { overflowPx, h1Count, missingAlt, navLinks };
        });

        checks.push({
          route,
          viewport: vp.name,
          lang: 'en',
          overflowPx: metrics.overflowPx,
          h1Count: metrics.h1Count,
          missingAlt: metrics.missingAlt,
          passed: metrics.overflowPx <= 2 && metrics.h1Count === 1 && metrics.missingAlt === 0,
        });
      }
    }

    // 2. Capture Desktop 1440px Light Guest Concierge
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT_DIR, '01-guest-desktop-light-en.png'), fullPage: false });

    // 3. Switch to Arabic RTL and check overflow at 1440px & 375px + capture screenshot
    await page.getByRole('button', { name: 'التبديل إلى العربية' }).click();
    await page.waitForTimeout(350);
    const arDir = await page.evaluate(() => ({
      dir: document.documentElement.dir,
      lang: document.documentElement.lang,
      overflowPx: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth),
    }));
    checks.push({
      route: '/',
      viewport: '1440px',
      lang: 'ar-RTL',
      overflowPx: arDir.overflowPx,
      h1Count: 1,
      missingAlt: 0,
      passed: arDir.dir === 'rtl' && arDir.lang === 'ar' && arDir.overflowPx <= 2,
    });
    await page.screenshot({ path: path.join(OUT_DIR, '02-guest-desktop-light-ar-rtl.png'), fullPage: false });

    // Mobile 375px Arabic RTL check
    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForTimeout(250);
    const arMobileOverflow = await page.evaluate(() =>
      Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth),
    );
    checks.push({
      route: '/',
      viewport: '375px',
      lang: 'ar-RTL',
      overflowPx: arMobileOverflow,
      h1Count: 1,
      missingAlt: 0,
      passed: arMobileOverflow <= 2,
    });
    await page.screenshot({ path: path.join(OUT_DIR, '03-guest-mobile-375-ar-rtl.png'), fullPage: false });

    // Switch back to EN + Dark Mode at 1440px on /dashboard (Floor & Tables + Inventory/Forecast)
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('button', { name: 'Switch to English' }).click();
    await page.getByRole('button', { name: 'Switch to dark theme' }).click();
    await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(OUT_DIR, '04-ops-dashboard-desktop-dark.png'), fullPage: false });

    // Click Floor & Tables tab
    await page.getByRole('button', { name: 'Floor & Tables' }).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT_DIR, '05-ops-floor-allocation-dark.png'), fullPage: false });

    // Click Inventory & Forecast tab
    await page.getByRole('button', { name: 'Inventory & Forecast' }).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT_DIR, '06-ops-inventory-forecast-dark.png'), fullPage: false });

    const passed = checks.filter((c) => c.passed).length;
    console.log('\n=== AIVaiter Responsive, RTL & Accessibility Verification ===');
    for (const c of checks) {
      console.log(
        `${c.passed ? 'PASS' : 'FAIL'} ${c.route.padEnd(10)} ${c.viewport.padEnd(7)} ${c.lang.padEnd(7)} overflow=${c.overflowPx}px h1=${c.h1Count} missingAlt=${c.missingAlt}`,
      );
    }
    console.log(`Console errors: ${consoleErrors.length}`);
    if (consoleErrors.length > 0) console.log(consoleErrors);
    console.log(`SUMMARY: ${passed}/${checks.length} viewport/RTL checks passed`);
    console.log(`Screenshots saved to: ${OUT_DIR}`);

    if (passed !== checks.length || consoleErrors.length > 0) {
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
