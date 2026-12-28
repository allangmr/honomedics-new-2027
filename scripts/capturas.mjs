// Genera las capturas de verificación (escritorio, tableta y móvil) contra un
// servidor ya en ejecución. Requiere Google Chrome instalado.
//   node scripts/capturas.mjs [urlBase] [directorioSalida]
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const base = process.argv[2] ?? 'http://127.0.0.1:4321';
const out = path.resolve(process.argv[3] ?? 'docs/capturas');
mkdirSync(out, { recursive: true });

const chrome = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser = await puppeteer.launch({ executablePath: chrome, headless: true });

const sizes = [
  { name: 'movil-375', width: 375, height: 812, scale: 2 },
  { name: 'movil-390', width: 390, height: 844, scale: 2 },
  { name: 'tablet-768', width: 768, height: 1024, scale: 1 },
  { name: 'escritorio-1024', width: 1024, height: 768, scale: 1 },
  { name: 'escritorio-1440', width: 1440, height: 900, scale: 1 },
  { name: 'escritorio-1920', width: 1920, height: 1080, scale: 1 },
];

for (const { name, width, height, scale } of sizes) {
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: scale, isMobile: width < 768, hasTouch: width < 768 });
  await page.goto(base, { waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(out, `${name}.png`) });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  console.log(`${name}: ${width}x${height} · desbordamiento horizontal ${overflow}px`);
  await page.close();
}

// Páginas completas
for (const [name, width, height, scale] of [['completa-1440', 1440, 900, 1], ['completa-movil-390', 390, 844, 2]]) {
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: scale, isMobile: width < 768 });
  await page.goto(base, { waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(out, `${name}.png`), fullPage: true });
  await page.close();
}

await browser.close();
