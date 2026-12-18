import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BookDetail } from './BookDetail';
import { getPublishedBook, getRelatedPublishedBooks, getBookReviews } from '@/lib/catalog-server';
import { effectivePrice } from '@/lib/pricing';
import { SITE_NAME, absoluteUrl, jsonLd, truncate } from '@/lib/site';

type Props = { params: Promise<{ id: string }> };

export const revalidate = 300;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const book = await getPublishedBook(id);
  if (!book) return { title: 'Libro no encontrado', robots: { index: false, follow: false } };

  const title = `${book.title} — ${book.author_name}`;
  const description = truncate(
    book.description || `Comprá ${book.title} de ${book.author_name} (${book.category}) en ${SITE_NAME}. Envíos a todo el país.`
  );
  const url = `/libro/${book.id}`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'book',
      title,
      description,
      url,
      images: book.cover_url ? [{ url: book.cover_url, alt: `Tapa de ${book.title}` }] : undefined,
    },
    twitter: { card: 'summary_large_image', title, description, images: book.cover_url ? [book.cover_url] : undefined },
  };
}

export default async function BookPage({ params }: Props) {
  const { id } = await params;
  const book = await getPublishedBook(id);
  if (!book) notFound();

  const [related, reviews] = await Promise.all([getRelatedPublishedBooks(book.category, book.id), getBookReviews(book.id)]);

  const price = effectivePrice(book);
  const inStock = book.stock == null || book.stock > 0;
  const avg = reviews.length > 0 ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : null;

  // Para libros se usa Product (permite precio/stock/reseñas en resultados enriquecidos)
  // con additionalType Book; el Book "puro" no admite offers en Google.
  const structured = [
    {
      '@context': 'https://schema.org',
      '@type': ['Product', 'Book'],
      '@id': absoluteUrl(`/libro/${book.id}#book`),
      name: book.title,
      description: book.description || undefined,
      image: book.cover_url || undefined,
      url: absoluteUrl(`/libro/${book.id}`),
      sku: book.id,
      category: book.category,
      inLanguage: 'es',
      numberOfPages: book.pages || undefined,
      datePublished: book.year ? String(book.year) : undefined,
      author: { '@type': 'Person', name: book.author_name },
      brand: { '@type': 'Brand', name: SITE_NAME },
      offers: {
        '@type': 'Offer',
        url: absoluteUrl(`/libro/${book.id}`),
        priceCurrency: 'ARS',
        price: price.toFixed(2),
        availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
        itemCondition: 'https://schema.org/NewCondition',
        seller: { '@type': 'Organization', name: SITE_NAME },
      },
      ...(avg !== null && {
        aggregateRating: { '@type': 'AggregateRating', ratingValue: avg.toFixed(1), reviewCount: reviews.length, bestRating: 5, worstRating: 1 },
        review: reviews.slice(0, 10).map(r => ({
          '@type': 'Review',
          author: { '@type': 'Person', name: r.reviewer_name },
          datePublished: r.created_at,
          reviewRating: { '@type': 'Rating', ratingValue: r.rating, bestRating: 5, worstRating: 1 },
          reviewBody: r.comment || undefined,
        })),
      }),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Inicio', item: absoluteUrl('/') },
        { '@type': 'ListItem', position: 2, name: 'Catálogo', item: absoluteUrl('/catalogo') },
        { '@type': 'ListItem', position: 3, name: book.category, item: absoluteUrl(`/catalogo?categoria=${encodeURIComponent(book.category)}`) },
        { '@type': 'ListItem', position: 4, name: book.title, item: absoluteUrl(`/libro/${book.id}`) },
      ],
    },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structured) }} />
      <BookDetail book={book} related={related} initialReviews={reviews} />
    </>
  );
}
