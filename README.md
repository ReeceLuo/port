# Portfolio

Static portfolio built with Astro and deployed on Vercel. An ASCII / pixel-art animation runs in the background.

```
npm install
npm run dev       # http://localhost:4321
npm run build     # type-check + static build → dist/
```

## Layout

```
src/
├─ data/site.ts              # name, links, background scene: edit this first
├─ content/
│  ├─ experience/*.md        # one file per role (frontmatter schema in content.config.ts)
│  └─ projects/*.md
├─ content.config.ts         # zod schemas for the collections above
├─ layouts/Base.astro        # <head>, SEO, mounts the ASCII background
├─ pages/index.astro, 404.astro
├─ components/               # Hero, Section, ExperienceItem, ProjectItem, Footer, AsciiBackground
├─ styles/global.css         # design tokens (colors, fluid type/space), light + dark
└─ ascii/
   ├─ engine.ts              # canvas renderer: timing, resize, pause, reduced motion
   ├─ types.ts               # Scene interface
   ├─ ramps.ts               # character ramps (dark → bright)
   └─ scenes/
      ├─ index.ts            # scene registry (key → factory)
      ├─ plasma.ts           # math-driven field (default)
      └─ image.ts            # image / pixel art → ASCII (sprites in public/art/)
```

## Adding an ASCII scene

A scene only writes brightness values (0–1) into `grid.field`. The engine maps them to glyphs and draws them.

```ts
export const myScene: Scene = {
  name: 'mine',
  update({ cols, rows, field }, { t, pointer }) {
    for (let i = 0; i < field.length; i++) field[i] = /* 0..1 */;
  },
};
```

Register the scene in `scenes/index.ts`, then set `backgroundScene` in `site.ts`.

Performance budget: about 2 kB of gzipped JS in total. The engine calls `fillText` once per row, caps the frame rate (24 fps by default), pauses when the tab is hidden, and draws a single static frame when the visitor prefers reduced motion.

## Deploy

Import the repo in Vercel. It detects Astro automatically (build command `npm run build`, output folder `dist`), so no `vercel.json` is needed.
