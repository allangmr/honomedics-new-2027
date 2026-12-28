// Prepara los recursos gráficos a partir de los originales (no los modifica).
//   1. Recorta el margen blanco del logo en una COPIA de presentación.
//   2. Mide los colores dominantes del logo para el sistema de diseño.
//   3. Genera el recorte móvil del hero (rostro centrado, hombros visibles).
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const logoOriginal = path.join(root, 'src/assets/brand/honomedics-logo-original.png');
const logoPresentation = path.join(root, 'src/assets/brand/honomedics-logo.png');
const heroOriginal = path.join(root, 'src/assets/hero/hero-honomedics.png');
const heroMobile = path.join(root, 'src/assets/hero/hero-honomedics-mobile.png');

// 1. Logo: recorte del margen blanco exterior.
const trimmed = await sharp(logoOriginal)
  .trim({ background: '#ffffff', threshold: 12 })
  .png({ compressionLevel: 9 })
  .toFile(logoPresentation);
console.log('logo presentation copy:', trimmed);

// 2. Colores dominantes (se ignoran el blanco y los tonos intermedios antialias).
const { data, info } = await sharp(logoPresentation).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const buckets = new Map();
for (let i = 0; i < data.length; i += info.channels) {
  const r = data[i], g = data[i + 1], b = data[i + 2];
  if (r > 235 && g > 235 && b > 235) continue;
  if (r > 200 && g > 200 && b > 200) continue;
  // Cuantizar a pasos de 4 para agrupar variaciones de compresión.
  const key = [r, g, b].map((v) => Math.round(v / 4) * 4);
  const hex = '#' + key.map((v) => v.toString(16).padStart(2, '0')).join('');
  buckets.set(hex, (buckets.get(hex) ?? 0) + 1);
}
const sorted = [...buckets.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
console.log('colores dominantes del logo:', sorted);

// 3. Recorte móvil del hero: tercio derecho del panorama, 1021 x 836.
const meta = await sharp(heroOriginal).metadata();
const cropWidth = 1021;
await sharp(heroOriginal)
  .extract({ left: meta.width - cropWidth, top: 0, width: cropWidth, height: meta.height })
  .png({ compressionLevel: 9 })
  .toFile(heroMobile);
console.log('hero mobile crop:', cropWidth, 'x', meta.height);

// 4. Favicons y copia pública del logo (desde el archivo original, sin redibujar).
const logoSquare = await sharp(logoPresentation)
  .resize(180, 180, { fit: 'contain', background: '#ffffff' })
  .png()
  .toBuffer();
await sharp(logoSquare).resize(64, 64).png().toFile(path.join(root, 'public/favicon.png'));
await sharp(logoSquare).png().toFile(path.join(root, 'public/apple-touch-icon.png'));
await sharp(logoPresentation).png().toFile(path.join(root, 'public/honomedics-logo.png'));
console.log('favicons y logo público generados');

// 5. Imagen Open Graph 1200 x 630 desde el hero (sin textos).
const ogHeight = 630;
const scaled = await sharp(heroOriginal).resize({ height: ogHeight }).toBuffer();
const ogMeta = await sharp(scaled).metadata();
await sharp(scaled)
  .extract({ left: ogMeta.width - 1200, top: 0, width: 1200, height: ogHeight })
  .jpeg({ quality: 86 })
  .toFile(path.join(root, 'public/og-honomedics.jpg'));
console.log('og image generada');
