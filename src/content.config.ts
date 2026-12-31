import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'

// Everything except the title is optional, and blanks are accepted,
// so a half-filled form never stops the site from publishing.
const text = z.union([z.string(), z.number()]).nullish().transform((v) => String(v ?? '').trim())

const recipes = defineCollection({
  loader: glob({ base: './src/content/recipes', pattern: '**/*.md' }),
  schema: z.object({
    title: z.coerce.string(),
    category: text,
    description: text,
    photo: text,
    photoCrop: text,
    photoCredit: text,
    from: text,
    servings: text,
    time: text,
    ingredients: text,
    steps: text,
  }),
})

export const collections = { recipes }
