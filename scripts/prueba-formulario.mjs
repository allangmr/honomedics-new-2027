// Prueba real del formulario en el navegador: rellena los campos, envía y
// comprueba el formato de la petición y la respuesta del servidor.
//   node scripts/prueba-formulario.mjs [url]   (por defecto http://127.0.0.1:4321)
// Envío real desde el navegador al servidor local (sin clave de Resend: se espera 503).
import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 900 });
await page.goto(process.argv[2] ?? 'http://127.0.0.1:4321/', { waitUntil: 'networkidle0' });
let enviado = null;
page.on('request', (r) => { if (r.method() === 'POST' && r.url().includes('/api/contacto')) enviado = { contentType: r.headers()['content-type'], body: r.postData()?.slice(0, 80) }; });
await page.evaluate(() => { document.getElementById('nombre').value = 'Ana Ríos'; document.getElementById('email').value = 'ana@example.com'; });
await page.click('[data-submit]');
await page.waitForFunction(() => { const t = document.querySelector('[data-form-status]')?.textContent ?? ''; return t.length > 0 && !t.startsWith('Enviando'); }, { timeout: 20000 });
const estado = await page.$eval('[data-form-status]', (e) => e.textContent.trim());
console.log(JSON.stringify({ enviado, estado }, null, 1));
await browser.close();
