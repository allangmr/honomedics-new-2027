// @ts-check
import { defineConfig, fontProviders } from 'astro/config';
import node from '@astrojs/node';
import vercel from '@astrojs/vercel';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// Vercel define VERCEL=1 durante la compilación. Ahí se usan sus funciones
// serverless; en cualquier otro caso, un servidor Node autónomo.
const isVercel = Boolean(process.env.VERCEL);

// https://astro.build/config
export default defineConfig({
  site: 'https://honomedics.com',
  // Las páginas de contenido se prerenderizan; solo la ruta del formulario y
  // las redirecciones de rutas antiguas se ejecutan bajo demanda.
  output: 'static',
  adapter: isVercel
    ? vercel()
    : node({
        mode: 'standalone',
        // Límite de cuerpo para toda petición al servidor (defensa en profundidad:
        // la ruta /api/contacto aplica además su propio límite).
        bodySizeLimit: 16 * 1024,
      }),
  integrations: [sitemap()],
  // Fuentes alojadas localmente (SIL Open Font License, ver src/fonts/licenses).
  // Astro genera @font-face, preload y ajustes de métricas de la fuente de respaldo.
  fonts: [
    {
      provider: fontProviders.local(),
      name: 'DM Sans',
      cssVariable: '--font-dm-sans',
      weights: ['400 700'],
      styles: ['normal'],
      options: {
        variants: [{ src: ['./src/fonts/dm-sans-latin.woff2'], weight: '400 700', style: 'normal' }],
      },
    },
    {
      provider: fontProviders.local(),
      name: 'DM Serif Display',
      cssVariable: '--font-dm-serif',
      weights: ['400'],
      styles: ['italic'],
      options: {
        variants: [{ src: ['./src/fonts/dm-serif-display-italic-latin.woff2'], weight: '400', style: 'italic' }],
      },
    },
  ],
  vite: {
    plugins: [tailwindcss()],
  },
  build: {
    // Las redirecciones permanentes se emiten como rutas bajo demanda (308),
    // no como páginas HTML de meta refresh.
    redirects: false,
  },
});
