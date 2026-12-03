import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, bypassCSP: true });
  page.on('pageerror', (e) => console.error('PAGE ERROR:', e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text());
  });
  await page.goto('http://127.0.0.1:5173/qa-lab.html');
  await page.getByRole('heading', { name: 'Balcão acolhedor', exact: true }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  assert(
    await page.evaluate(() =>
      Array.from(document.fonts).some((f) => f.family.includes('Nunito') && f.status === 'loaded')
    )
  );
  assert.equal(await page.locator('.ds-chip').count(), 7);
  assert.equal(await page.locator('.ds-etapas [aria-current="step"]').count(), 2);
  await mkdir('qa/ui1-after', { recursive: true });
  await page.screenshot({
    path: 'qa/ui1-after/00-design-system.png',
    fullPage: true,
    animations: 'disabled'
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: 'qa/ui1-after/00-design-system-mobile.png',
    fullPage: true,
    animations: 'disabled'
  });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
} finally {
  await browser.close();
}
