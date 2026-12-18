import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AuthorDetail } from './AuthorDetail';
import { getAuthor, getBooksByAuthorName } from '@/lib/catalog-server';
import { SITE_NAME, absoluteUrl, jsonLd, truncate } from '@/lib/site';

type Props = { params: Promise<{ id: string }> };

export const revalidate = 300;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const author = await getAuthor(id);
  if (!author) return { title: 'Autor no encontrado', robots: { index: false, follow: false } };

  const title = `${author.name}: libros y biografía`;
  const description = truncate(author.bio || `Libros de ${author.name}${author.nationality ? `, autor/a de ${author.nationality}` : ''} disponibles en ${SITE_NAME}.`);

  return {
    title,
    description,
    alternates: { canonical: `/autor/${author.id}` },
    openGraph: {
      type: 'profile',
      title,
      description,
      url: `/autor/${author.id}`,
      images: author.photo_url ? [{ url: author.photo_url, alt: author.name }] : undefined,
    },
    twitter: { card: 'summary', title, description, images: author.photo_url ? [author.photo_url] : undefined },
  };
}

export default async function AuthorPage({ params }: Props) {
  const { id } = await params;
  const author = await getAuthor(id);
  if (!author) notFound();

  const books = await getBooksByAuthorName(author.name);

  const structured = [
    {
      '@context': 'https://schema.org',
      '@type': 'Person',
      '@id': absoluteUrl(`/autor/${author.id}#person`),
      name: author.name,
      description: author.bio || undefined,
      nationality: author.nationality || undefined,
      image: author.photo_url || undefined,
      url: absoluteUrl(`/autor/${author.id}`),
      jobTitle: 'Escritor',
      subjectOf: books.slice(0, 20).map(b => ({ '@type': 'Book', name: b.title, url: absoluteUrl(`/libro/${b.id}`) })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Inicio', item: absoluteUrl('/') },
        { '@type': 'ListItem', position: 2, name: 'Autores', item: absoluteUrl('/autores') },
        { '@type': 'ListItem', position: 3, name: author.name, item: absoluteUrl(`/autor/${author.id}`) },
      ],
    },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structured) }} />
      <AuthorDetail author={author} books={books} />
    </>
  );
}
