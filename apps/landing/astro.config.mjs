// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// SITE_URL is the live address, for example https://getpocketshop.com.
// It is used for the canonical link, the social preview image and the sitemap.
const site = process.env.SITE_URL ?? 'https://pocketshop.example';

export default defineConfig({
  site,
  integrations: [sitemap()],
  vite: { plugins: [tailwindcss()] },
  build: { inlineStylesheets: 'always' },
});
