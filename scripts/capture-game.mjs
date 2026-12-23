import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import { PNG } from 'pngjs';

const baseUrl = process.env.GAME_URL || 'https://miasma-mile.onrender.com';
// Live validation includes portrait mobile dimensions to match the phone gameplay viewport.
const outputDir = process.env.OUTPUT_DIR || 'artifacts';
await fs.mkdir(outputDir, { recursive: true });

const browser = await chromium.launch({ headless: true });
const results = [];

function measureForwardView(png, cameraView, viewport) {
  if (cameraView !== 'cockpit') return null;
  const portrait = viewport.width < viewport.height;
  const x0 = Math.floor(png.width * (portrait ? 0.15 : 0.18));
  const x1 = Math.ceil(png.width * (portrait ? 0.85 : 0.82));
  const y0 = Math.floor(png.height * (portrait ? 0.16 : 0.12));
  const y1 = Math.ceil(png.height * 0.62);
  let sum = 0, sumSq = 0, dark = 0, count = 0;
  for (let y = y0; y < y1; y += 2) {
    for (let x = x0; x < x1; x += 2) {
      const i = (y * png.width + x) * 4;
      const luminance = 0.2126 * png.data[i] + 0.7152 * png.data[i + 1] + 0.0722 * png.data[i + 2];
      sum += luminance; sumSq += luminance * luminance;
      if (luminance < 16) dark++;
      count++;
    }
  }
  const meanLuminance = sum / Math.max(1, count);
  const luminanceStdDev = Math.sqrt(Math.max(0, sumSq / Math.max(1, count) - meanLuminance * meanLuminance));
  const darkPixelRatio = dark / Math.max(1, count);
  const maxDarkPixelRatio = portrait ? 0.55 : 0.60;
  return {
    meanLuminance: Number(meanLuminance.toFixed(2)),
    luminanceStdDev: Number(luminanceStdDev.toFixed(2)),
    darkPixelRatio: Number(darkPixelRatio.toFixed(4)),
    maxDarkPixelRatio,
    pass: meanLuminance >= 5 && luminanceStdDev >= 8 && darkPixelRatio <= maxDarkPixelRatio,
  };
}

async function capture(name, viewport, isMobile = false, cameraView = 'chase') {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: isMobile ? 1 : 1,
    isMobile,
    hasTouch: isMobile,
  });
  const page = await context.newPage();
  // Third-party font hosts can stall Playwright's screenshot font-readiness gate.
  // Use local browser fallback fonts during visual verification; game rendering is unchanged.
  await page.route('https://fonts.bunny.net/**', route => route.abort());
  const consoleErrors = [];
  const pageErrors = [];
  const r35AssetResponses = [];
  const cockpitAssetResponses = [];
  const r35LoadMessages = [];
  let resolveR35Loaded;
  let resolveR35CockpitLoaded;
  const r35Loaded = new Promise(resolve => { resolveR35Loaded = resolve; });
  const r35CockpitLoaded = new Promise(resolve => { resolveR35CockpitLoaded = resolve; });
  page.on('response', response => {
    if (/\/(r35_2013|r35_cockpit|r35)\.glb$/i.test(new URL(response.url()).pathname)) {
      const asset = { status: response.status(), contentLength: response.headers()['content-length'] || null, url: response.url() };
      r35AssetResponses.push(asset);
      if (/r35_cockpit\.glb$/i.test(new URL(response.url()).pathname)) cockpitAssetResponses.push(asset);
    }
  });
  page.on('console', message => {
    if (message.type() === 'error') consoleErrors.push(message.text());
    if (message.text().includes('[R35]')) {
      r35LoadMessages.push(message.text());
      if (message.text().includes('GLB vehicle loaded')) resolveR35Loaded();
      if (message.text().includes('cockpit interior loaded')) resolveR35CockpitLoaded();
    }
  });
  page.on('pageerror', error => pageErrors.push(error.message));

  const url = new URL(baseUrl);
  url.searchParams.set('autostart', '1');
  url.searchParams.set('captureView', cameraView);
  url.searchParams.set('capture', Date.now().toString());

  const response = await page.goto(url.toString(), {
    waitUntil: 'domcontentloaded',
    timeout: 60000,
  });
  // Capture the actual launch grid, not a late frame after the opponents have spread out.
  // Wait for the uploaded R35 model to finish loading, then allow one second for the scene to settle.
  const requiredAssets = cameraView === 'cockpit' ? Promise.all([r35Loaded, r35CockpitLoaded]) : r35Loaded;
  await Promise.race([requiredAssets, page.waitForTimeout(18000)]);
  // Exercise the live simulation before capture: autostart alone leaves the car stationary.
  await page.keyboard.down('ArrowUp');
  await page.keyboard.down('ShiftLeft');
  await page.waitForTimeout(12000);

  const canvasCount = await page.locator('canvas').count();
  const canvasVisible = canvasCount > 0 && await page.locator('canvas').first().isVisible().catch(() => false);
  const title = await page.title();
  const screenshotPath = `${outputDir}/${name}.png`;
  // Drop any unresolved remote font faces so screenshot capture cannot wait on them.
  await page.evaluate(() => document.fonts.clear());
  const screenshotBuffer = await page.screenshot({ path: screenshotPath, fullPage: false, animations: 'disabled', timeout: 45000 });
  const visualMetrics = measureForwardView(PNG.sync.read(screenshotBuffer), cameraView, viewport);
  await page.keyboard.up('ShiftLeft');
  await page.keyboard.up('ArrowUp');

  let settingsUiCheck = null;
  let settingsScreenshot = null;
  let controlEditorCheck = null;
  let controlEditorScreenshot = null;
  let touchControlChecks = [];
  if (name === 'game-mobile-landscape-chase') {
    const settingsButton = page.locator('button[aria-label="遊戲設定"]');
    await settingsButton.click({ timeout: 10000 });
    const fpsOptions = page.locator('[data-testid^="fps-option-"]');
    await page.locator('[data-testid="current-fps"]').waitFor({ state: 'visible', timeout: 10000 });
    const optionCount = await fpsOptions.count();
    const availableFps = await fpsOptions.evaluateAll((nodes) => nodes.map((node) => Number(node.getAttribute('data-testid')?.replace('fps-option-', ''))));
    const measuredRefreshRate = await page.locator('[data-testid="measured-refresh-rate"]').innerText();
    const measuredRate = Number(measuredRefreshRate.match(/[0-9]+/)?.[0] || 60);
    const expectedFps = [30, 60, ...(measuredRate >= 86 ? [90] : []), ...(measuredRate >= 112 ? [120] : [])];
    settingsScreenshot = `${outputDir}/game-mobile-settings-fps.png`;
    await page.screenshot({ path: settingsScreenshot, fullPage: false, animations: 'disabled', timeout: 45000 });
    const optionChecks = [];
    for (const fps of availableFps) {
      const option = page.locator(`[data-testid="fps-option-${fps}"]`);
      await option.click();
      const currentFps = await page.locator('[data-testid="current-fps"]').innerText();
      const selected = await option.getAttribute('aria-pressed');
      optionChecks.push({ fps, currentFps, selected, pass: currentFps.includes(String(fps)) && selected === 'true' });
    }
    const capabilityMatches = JSON.stringify(availableFps) === JSON.stringify(expectedFps);
    settingsUiCheck = { optionCount, availableFps, expectedFps, measuredRefreshRate, optionChecks, capabilityMatches, pass: capabilityMatches && optionChecks.every(check => check.pass) };
    await page.locator('button[aria-label="關閉設定"]').click();
    await page.locator('button[aria-label="按鍵設定"]').click();
    const editorControls = page.locator('button[aria-label^="調整"]');
    await page.locator('text=自訂觸控按鍵').waitFor({ state: 'visible', timeout: 10000 });
    const editorControlCount = await editorControls.count();
    controlEditorScreenshot = `${outputDir}/game-mobile-controls-editor.png`;
    await page.screenshot({ path: controlEditorScreenshot, fullPage: false, animations: 'disabled', timeout: 45000 });
    controlEditorCheck = {
      editorControlCount,
      expectedControlCount: 10,
      toolbarVisible: await page.getByRole('button', { name: '儲存' }).isVisible(),
      resetVisible: await page.getByRole('button', { name: '重置', exact: true }).isVisible(),
      pass: editorControlCount === 10 && await page.getByRole('button', { name: '儲存' }).isVisible() && await page.getByRole('button', { name: '重置', exact: true }).isVisible(),
    };
    await page.getByRole('button', { name: '取消' }).click();
  }

  if (name === 'game-mobile-landscape-chase') {
    const heldControls = ['左轉', '右轉', '氮氣', '開火', '煞車', '加速油門'];
    for (const label of heldControls) {
      const control = page.locator(`button[aria-label="${label}"]`);
      const found = await control.count();
      if (!found) {
        touchControlChecks.push({ label, found: false, pressed: false, released: false, pass: false });
        continue;
      }
      await control.evaluate((element) => {
        element.dispatchEvent(new PointerEvent('pointerdown', {
          bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch',
          isPrimary: true, buttons: 1, pressure: 0.5,
        }));
      });
      await page.waitForTimeout(80);
      const pressed = await control.getAttribute('aria-pressed');
      await control.evaluate((element) => {
        element.dispatchEvent(new PointerEvent('pointerup', {
          bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch',
          isPrimary: true, buttons: 0, pressure: 0,
        }));
      });
      await page.waitForTimeout(80);
      const released = await control.getAttribute('aria-pressed');
      touchControlChecks.push({ label, found: true, pressed: pressed === 'true', released: released === 'false', pass: pressed === 'true' && released === 'false' });
    }
  }

  const result = {
    name,
    cameraView,
    url: url.toString(),
    httpStatus: response?.status() ?? null,
    pageTitle: title,
    canvasCount,
    canvasVisible,
    screenshot: screenshotPath,
    visualMetrics,
    settingsUiCheck,
    settingsScreenshot,
    controlEditorCheck,
    controlEditorScreenshot,
    touchControlChecks,
    consoleErrors,
    pageErrors,
    r35AssetResponses,
    cockpitAssetResponses,
    r35LoadMessages,
    capturedAt: new Date().toISOString(),
  };
  results.push(result);
  await context.close();
  return result;
}

try {
  // Mobile-only validation: both phone orientations and both camera modes.
  await capture('game-mobile-landscape-chase', { width: 844, height: 390 }, true, 'chase');
  await capture('game-mobile-landscape-cockpit', { width: 844, height: 390 }, true, 'cockpit');
  await capture('game-mobile-portrait-chase', { width: 390, height: 844 }, true, 'chase');
  await capture('game-mobile-portrait-cockpit', { width: 390, height: 844 }, true, 'cockpit');

  // Capture the title/menu on a fresh mobile session.
  const menuContext = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const menuPage = await menuContext.newPage();
  await menuPage.route('https://fonts.bunny.net/**', route => route.abort());
  const menuResponse = await menuPage.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await menuPage.waitForTimeout(1800);
  const menuScreenshot = `${outputDir}/game-mobile-main-menu.png`;
  await menuPage.evaluate(() => document.fonts.clear());
  await menuPage.screenshot({ path: menuScreenshot, fullPage: false, animations: 'disabled', timeout: 45000 });
  const menuPageErrors = [];
  results.push({
    name: 'game-mobile-main-menu',
    httpStatus: menuResponse?.status() ?? null,
    pageTitle: await menuPage.title(),
    buttonCount: await menuPage.locator('button').count(),
    screenshot: menuScreenshot,
    pageErrors: menuPageErrors,
  });
  await menuContext.close();

  await fs.writeFile(`${outputDir}/capture-report.json`, JSON.stringify(results, null, 2));
  const failed = results.some(r =>
    !r.httpStatus || r.httpStatus >= 400 ||
    (r.name !== 'game-mobile-main-menu' && (
      !r.canvasVisible || r.pageErrors.length > 0 ||
      !r.r35AssetResponses.some(a => a.status === 200 && /\/r35\.glb/i.test(a.url)) ||
      !r.r35LoadMessages.some(m => m.includes('GLB vehicle loaded')) ||
      (r.cameraView === 'cockpit' && (
        !r.cockpitAssetResponses.some(a => a.status === 200) ||
        !r.r35LoadMessages.some(m => m.includes('cockpit interior loaded'))
      )) ||
      (r.visualMetrics && !r.visualMetrics.pass) ||
      (r.settingsUiCheck && !r.settingsUiCheck.pass) ||
      (r.controlEditorCheck && !r.controlEditorCheck.pass) ||
      (r.touchControlChecks && r.touchControlChecks.some(check => !check.pass))
    ))
  );
  if (failed) process.exitCode = 1;
} finally {
  await browser.close();
}
