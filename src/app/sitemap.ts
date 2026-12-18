import type { MetadataRoute } from 'next';
import { getSitemapBooks, getSitemapAuthors } from '@/lib/catalog-server';
import { CATEGORY_NAMES } from '@/lib/categories';
import { absoluteUrl } from '@/lib/site';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [books, authors] = await Promise.all([getSitemapBooks(), getSitemapAuthors()]);

  const staticPages: MetadataRoute.Sitemap = [
    { url: absoluteUrl('/'), changeFrequency: 'daily', priority: 1 },
    { url: absoluteUrl('/catalogo'), changeFrequency: 'daily', priority: 0.9 },
    { url: absoluteUrl('/catalogo?novedades=1'), changeFrequency: 'daily', priority: 0.7 },
    { url: absoluteUrl('/autores'), changeFrequency: 'weekly', priority: 0.6 },
    ...['nosotros', 'envios', 'formas-de-pago', 'faq', 'contacto'].map(p => ({
      url: absoluteUrl(`/${p}`),
      changeFrequency: 'monthly' as const,
      priority: 0.4,
    })),
  ];

  const categoryPages: MetadataRoute.Sitemap = CATEGORY_NAMES.map(name => ({
    url: absoluteUrl(`/catalogo?categoria=${encodeURIComponent(name)}`),
    changeFrequency: 'daily',
    priority: 0.8,
  }));

  const bookPages: MetadataRoute.Sitemap = books.map(b => ({
    url: absoluteUrl(`/libro/${b.id}`),
    lastModified: b.created_at ? new Date(b.created_at) : undefined,
    changeFrequency: 'weekly',
    priority: 0.7,
  }));

  const authorPages: MetadataRoute.Sitemap = authors.map(a => ({
    url: absoluteUrl(`/autor/${a.id}`),
    lastModified: a.created_at ? new Date(a.created_at) : undefined,
    changeFrequency: 'monthly',
    priority: 0.5,
  }));

  return [...staticPages, ...categoryPages, ...bookPages, ...authorPages];
}
