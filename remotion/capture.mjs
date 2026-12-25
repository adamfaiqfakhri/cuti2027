// Takes the app screens used in the film. Run `npm run dev -- --port 5199`, then `node remotion/capture.mjs` (needs Playwright).
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1680, height: 945 }, deviceScaleFactor: 2 });
await page.goto('http://localhost:5199');
const shot = async (name) => {
  await page.waitForTimeout(700);
  await page.screenshot({ path: `public/app/${name}.jpg`, type: 'jpeg', quality: 90 });
};
const middle = async (locator) => {
  const b = await locator.boundingBox();
  return [b.x + b.width / 2, b.y + b.height / 2].map(Math.round);
};

await shot('start');
const cells = await page.$$eval('[data-date]', (all) =>
  all.map((e) => {
    const r = e.getBoundingClientRect();
    return [r.x + r.width / 2, r.y + r.height / 2, r.width, r.height].map((n) => Math.round(n * 100) / 100);
  }),
);
const day = page.locator('[data-date="2027-03-09"]');
const taps = { day: await middle(day) };
await day.click();
await shot('tap');
const add = page.getByRole('button', { name: '+ Partner' });
taps.partner = await middle(add);
await add.click();
await page.locator('select').nth(1).selectOption('KTN');
await shot('partner');
taps.share = await middle(page.getByRole('link', { name: /WhatsApp/ }).first());
writeFileSync('remotion/app.json', JSON.stringify({ width: 1680, height: 945, taps, cells }));
await browser.close();
