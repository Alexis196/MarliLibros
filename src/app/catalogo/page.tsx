import type { Metadata } from 'next';
import { CatalogoClient } from './CatalogoClient';
import { getCatalogFirstPage } from '@/lib/catalog-server';
import { queryCatalog, CATALOG_PAGE_SIZE as PAGE_SIZE } from '@/lib/catalog-query';
import { CATEGORY_NAMES } from '@/lib/categories';
import { SITE_NAME, absoluteUrl, jsonLd, truncate } from '@/lib/site';

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

function readFilters(sp: { [key: string]: string | string[] | undefined }) {
  const categoryRaw = first(sp.categoria);
  const category = CATEGORY_NAMES.includes(categoryRaw) ? categoryRaw : null;
  const author = first(sp.autor).slice(0, 120) || null;
  const novedades = first(sp.novedades) === '1';
  const search = first(sp.search).slice(0, 80).trim();
  return { category, author, novedades, search };
}

function describe({ category, author, novedades, search }: ReturnType<typeof readFilters>) {
  if (search) return { title: `Resultados para “${search}”`, h: search };
  if (author) return { title: `Libros de ${author}`, h: author };
  if (novedades) return { title: 'Novedades: últimos libros que llegaron', h: 'novedades' };
  if (category) return { title: `${category}: libros y productos`, h: category };
  return { title: 'Catálogo completo de libros', h: 'catálogo' };
}

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const f = readFilters(await searchParams);
  const { title } = describe(f);
  const description = truncate(
    f.category
      ? `Comprá online ${f.category.toLowerCase()} en ${SITE_NAME}. Envíos a todo el país, pagá con tarjeta o Mercado Pago.`
      : f.author
      ? `Todos los libros de ${f.author} disponibles en ${SITE_NAME}.`
      : `Explorá el catálogo de ${SITE_NAME}: libros, juegos didácticos, tarot, rompecabezas y agendas con envíos a todo el país.`
  );

  // Los resultados de búsqueda libre no se indexan (infinitas combinaciones); categorías, autores
  // y novedades sí, cada uno con su propia URL canónica.
  const canonical = f.search
    ? '/catalogo'
    : f.category
    ? `/catalogo?categoria=${encodeURIComponent(f.category)}`
    : f.author
    ? `/catalogo?autor=${encodeURIComponent(f.author)}`
    : f.novedades
    ? '/catalogo?novedades=1'
    : '/catalogo';

  return {
    title,
    description,
    alternates: { canonical },
    robots: f.search ? { index: false, follow: true } : undefined,
    openGraph: { title, description, url: canonical },
  };
}

export default async function CatalogoPage({ searchParams }: { searchParams: SearchParams }) {
  const f = readFilters(await searchParams);
  const filters = { category: f.category, author: f.author, novedades: f.novedades, search: f.search, sort: 'recientes' as const };

  // Combinaciones acotadas (categoría / novedades / todo) van cacheadas; búsquedas y autores, directo.
  const cacheable = !f.search && !f.author;
  const { books, total } = cacheable ? await getCatalogFirstPage(filters, PAGE_SIZE) : await queryCatalog(filters, 0, PAGE_SIZE - 1).catch(() => ({ books: [], total: 0 }));

  const structured = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: describe(f).title,
    url: absoluteUrl('/catalogo'),
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: total,
      itemListElement: books.map((b, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        url: absoluteUrl(`/libro/${b.id}`),
        name: b.title,
      })),
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structured) }} />
      <CatalogoClient initial={{ books, total, category: f.category, author: f.author, novedades: f.novedades, search: f.search }} />
    </>
  );
}
