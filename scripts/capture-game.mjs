import { chromium } from 'playwright';
import fs from 'node:fs/promises';

const baseUrl = process.env.GAME_URL || 'https://miasma-mile.onrender.com';
const outputDir = 'artifacts';
await fs.mkdir(outputDir, { recursive: true });

const browser = await chromium.launch({ headless: true });
const results = [];

async function capture(name, viewport, isMobile = false, cameraView = 'chase') {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: isMobile ? 1 : 1,
    isMobile,
    hasTouch: isMobile,
  });
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', message => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', error => pageErrors.push(error.message));

  const url = new URL(baseUrl);
  url.searchParams.set('autostart', '1');
  url.searchParams.set('captureView', cameraView);
  url.searchParams.set('capture', Date.now().toString());

  const response = await page.goto(url.toString(), {
    waitUntil: 'domcontentloaded',
    timeout: 90000,
  });
  await page.waitForTimeout(18000);

  const canvasCount = await page.locator('canvas').count();
  const canvasVisible = canvasCount > 0 && await page.locator('canvas').first().isVisible().catch(() => false);
  const title = await page.title();
  const screenshotPath = `${outputDir}/${name}.png`;
  await page.screenshot({ path: screenshotPath, fullPage: false, animations: 'disabled' });

  const result = {
    name,
    url: url.toString(),
    httpStatus: response?.status() ?? null,
    pageTitle: title,
    canvasCount,
    canvasVisible,
    screenshot: screenshotPath,
    consoleErrors,
    pageErrors,
    capturedAt: new Date().toISOString(),
  };
  results.push(result);
  await context.close();
  return result;
}

try {
  await capture('game-desktop-chase', { width: 1440, height: 900 }, false, 'chase');
  await capture('game-desktop-cockpit', { width: 1440, height: 900 }, false, 'cockpit');
  await capture('game-mobile-chase', { width: 844, height: 390 }, true, 'chase');
  await capture('game-mobile-cockpit', { width: 844, height: 390 }, true, 'cockpit');
  await fs.writeFile(`${outputDir}/capture-report.json`, JSON.stringify(results, null, 2));
  const failed = results.some(r => !r.httpStatus || r.httpStatus >= 400 || !r.canvasVisible || r.pageErrors.length > 0);
  if (failed) process.exitCode = 1;
} finally {
  await browser.close();
}
