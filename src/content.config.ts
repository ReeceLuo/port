import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

/** One markdown file per role in src/content/experience/. Body = bullet points / description. */
const experience = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/experience' }),
  schema: z.object({
    company: z.string(),
    role: z.string(),
    location: z.string().optional(),
    start: z.coerce.date(),
    end: z.coerce.date().optional(), // omit = "Present"
    url: z.string().url().optional(),
    tags: z.array(z.string()).default([]),
  }),
});

/** Optional: side projects / highlights. */
const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    url: z.string().url().optional(),
    repo: z.string().url().optional(),
    tags: z.array(z.string()).default([]),
    order: z.number().default(0),
  }),
});

export const collections = { experience, projects };
