import type { ImageMetadata } from 'astro'
import { getCollection } from 'astro:content'
import type { Section } from './match'

export const SITE_NAME = 'Classic Beggs'

const photos = import.meta.glob<{ default: ImageMetadata }>(
  '/src/assets/recipes/**/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}',
  { eager: true },
)

/** A missing photo gives undefined instead of failing the build. */
export const findPhoto = (path: string) => photos[path]?.default

export const allRecipes = async () =>
  (await getCollection('recipes')).sort((a, b) => a.data.title.localeCompare(b.data.title))

/** One item per line. A line ending in ":" starts a new section, e.g. "Frosting:". */
export function toSections(value: string): Section[] {
  const sections: Section[] = [{ heading: '', items: [] }]
  for (const raw of value.split('\n')) {
    const line = raw.trim()
    if (!line) continue
    if (line.endsWith(':')) sections.push({ heading: line.slice(0, -1), items: [] })
    else sections.at(-1)!.items.push(line.replace(/^([-*•]|\d+[.)])\s+/, ''))
  }
  return sections.filter((s) => s.heading || s.items.length)
}
