// @ts-check
import { defineConfig } from 'astro/config';

// Static output — Vercel serves dist/ directly, no adapter needed.
// Add @astrojs/vercel only if you later need SSR / API routes.
export default defineConfig({
  site: 'https://example.vercel.app', // TODO: set your domain (used for canonical URLs / sitemap)
  output: 'static',
});
