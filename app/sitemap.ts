import type { MetadataRoute } from 'next';
import { INTERACTION_RULES } from '@/lib/dur-rules';
import { getWithPillBundle } from '@/lib/genrank-live';
import { getSiteBaseUrl } from '@/lib/withpill-types';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getSiteBaseUrl();
  const bundle = await getWithPillBundle();
  const now = new Date();

  const entries: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: now, changeFrequency: 'weekly', priority: 1.0 },
    { url: `${base}/audit`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
  ];

  for (const rule of INTERACTION_RULES) {
    entries.push({
      url: `${base}/pair/${encodeURIComponent(rule.slug)}`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.85,
    });
  }

  for (const ck of bundle.categoryOrder) {
    entries.push({
      url: `${base}/category/${encodeURIComponent(ck)}`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.8,
    });
  }

  for (const slug of Object.keys(bundle.questionDetails)) {
    entries.push({
      url: `${base}/question/${encodeURIComponent(slug)}`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.7,
    });
  }

  const seenBrands = new Set<string>();
  for (const item of bundle.allItems.slice(0, 80)) {
    if (seenBrands.has(item.slug)) continue;
    seenBrands.add(item.slug);
    entries.push({
      url: `${base}/brand/${encodeURIComponent(item.slug)}`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.65,
    });
  }

  return entries;
}
