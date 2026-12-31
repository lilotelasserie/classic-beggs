# Classic Beggs

Static Astro site for `classicbeggs.livereggs.com`. Recipes are Markdown files in
`src/content/recipes`; photos are in `src/assets/recipes`. Family members edit
through Pages CMS, configured by `.pages.yml`.

- Local preview: `npm install`, then `npm run dev`
- Hosting: Vercel builds and publishes every change to `main`
- Site name: `SITE_NAME` in `src/lib/recipes.ts`
- Categories offered to editors: `.pages.yml`
