// Lecturas públicas del catálogo para Server Components (metadata, JSON-LD, sitemap, SSR).
// Usan la clave anónima y respetan RLS, igual que el cliente. Van cacheadas 5 minutos
// para no consultar la base en cada request de un bot o de un visitante.
//
// Si una consulta falla (permisos, red) se lanza el error DENTRO de la función cacheada:
// unstable_cache no guarda las excepciones, así que un fallo nunca queda "pegado" como un
// resultado vacío. Los wrappers exportados lo atrapan y devuelven un valor vacío sin romper la página.
import { unstable_cache } from 'next/cache';
import { supabase } from './supabase';
import type { Book } from '@/components/BookCard';
import type { Author } from '@/contexts/AuthorsContext';
import { CATEGORY_NAMES } from './categories';
import { BOOK_COLUMNS, AUTHOR_COLUMNS, queryCatalog, type CatalogFilters, type StoreSnapshot } from './catalog-query';

export { BOOK_COLUMNS, AUTHOR_COLUMNS };

const REVALIDATE = 300;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: string) => UUID.test(v);

export type PublicReview = { id: string; reviewer_name: string; rating: number; comment: string | null; created_at: string };

function ok<T>(res: { data: T | null; error: { message: string } | null }, label: string): T | null {
  if (res.error) throw new Error(`${label}: ${res.error.message}`);
  return res.data;
}

async function safe<T>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    console.error(`[catalog-server] ${label}`, err);
    return fallback;
  }
}

const cachedBook = unstable_cache(
  async (id: string): Promise<Book | null> =>
    (ok(await supabase.from('books').select(BOOK_COLUMNS).eq('id', id).eq('status', 'published').maybeSingle(), 'book') as Book | null) ?? null,
  ['book'],
  { revalidate: REVALIDATE, tags: ['books'] }
);
export const getPublishedBook = (id: string) => (isUuid(id) ? safe('book', () => cachedBook(id), null) : Promise.resolve(null));

const cachedRelated = unstable_cache(
  async (category: string, excludeId: string): Promise<Book[]> =>
    (ok(await supabase.from('books').select(BOOK_COLUMNS).eq('status', 'published').eq('category', category).neq('id', excludeId).limit(6), 'related') ?? []) as Book[],
  ['related'],
  { revalidate: REVALIDATE, tags: ['books'] }
);
export const getRelatedPublishedBooks = (category: string, excludeId: string) => safe('related', () => cachedRelated(category, excludeId), [] as Book[]);

const cachedReviews = unstable_cache(
  async (bookId: string): Promise<PublicReview[]> =>
    (ok(
      await supabase.from('reviews').select('id, reviewer_name, rating, comment, created_at').eq('book_id', bookId).order('created_at', { ascending: false }).limit(50),
      'reviews'
    ) ?? []) as PublicReview[],
  ['reviews'],
  { revalidate: REVALIDATE, tags: ['reviews'] }
);
export const getBookReviews = (bookId: string) => safe('reviews', () => cachedReviews(bookId), [] as PublicReview[]);

const cachedAuthor = unstable_cache(
  async (id: string): Promise<Author | null> =>
    (ok(await supabase.from('authors').select(AUTHOR_COLUMNS).eq('id', id).maybeSingle(), 'author') as Author | null) ?? null,
  ['author'],
  { revalidate: REVALIDATE, tags: ['authors'] }
);
export const getAuthor = (id: string) => (isUuid(id) ? safe('author', () => cachedAuthor(id), null) : Promise.resolve(null));

const cachedAllAuthors = unstable_cache(
  async (): Promise<Author[]> => (ok(await supabase.from('authors').select(AUTHOR_COLUMNS).order('name'), 'authors') ?? []) as Author[],
  ['authors-all'],
  { revalidate: REVALIDATE, tags: ['authors'] }
);
export const getAllAuthors = () => safe('authors-all', cachedAllAuthors, [] as Author[]);

const cachedBooksByAuthor = unstable_cache(
  async (authorName: string): Promise<Book[]> =>
    (ok(
      await supabase.from('books').select(BOOK_COLUMNS).eq('status', 'published').eq('author_name', authorName).order('created_at', { ascending: false }),
      'books-by-author'
    ) ?? []) as Book[],
  ['books-by-author'],
  { revalidate: REVALIDATE, tags: ['books'] }
);
export const getBooksByAuthorName = (authorName: string) => safe('books-by-author', () => cachedBooksByAuthor(authorName), [] as Book[]);

const cachedFirstPage = unstable_cache(
  async (filters: CatalogFilters, pageSize: number) => queryCatalog(filters, 0, pageSize - 1),
  ['catalog-first-page'],
  { revalidate: REVALIDATE, tags: ['books'] }
);
export const getCatalogFirstPage = (filters: CatalogFilters, pageSize: number) =>
  safe('catalog-first-page', () => cachedFirstPage(filters, pageSize), { books: [] as Book[], total: 0 });

// Datos de la portada. Se calcula una vez cada 5 min para todos los visitantes
// (antes cada visitante nuevo disparaba 3 + una consulta por categoría desde el navegador).
const cachedStore = unstable_cache(
  async (): Promise<StoreSnapshot> => {
    const now = new Date().toISOString();
    const [novedadesRes, featuredRes, totalRes, categoryPairs] = await Promise.all([
      supabase.from('books').select(BOOK_COLUMNS).eq('status', 'published').gt('new_until', now).order('created_at', { ascending: false }).limit(12),
      supabase.from('books').select(BOOK_COLUMNS).eq('status', 'published').eq('featured', true).order('created_at', { ascending: false }).limit(12),
      supabase.from('books').select('id', { count: 'exact', head: true }).eq('status', 'published'),
      // Conteos exactos (head) y no un select de todas las filas, que PostgREST corta en 1000.
      Promise.all(
        CATEGORY_NAMES.map(async name => {
          const res = await supabase.from('books').select('id', { count: 'exact', head: true }).eq('status', 'published').eq('category', name);
          if (res.error) throw new Error(`category count: ${res.error.message}`);
          return [name, res.count ?? 0] as const;
        })
      ),
    ]);

    let featured = (ok(featuredRes, 'featured') ?? []) as Book[];
    const novedades = (ok(novedadesRes, 'novedades') ?? []) as Book[];
    if (totalRes.error) throw new Error(`total: ${totalRes.error.message}`);

    if (featured.length < 5) {
      const recent = (ok(
        await supabase.from('books').select(BOOK_COLUMNS).eq('status', 'published').order('created_at', { ascending: false }).limit(12),
        'recent'
      ) ?? []) as Book[];
      const ids = new Set(featured.map(b => b.id));
      featured = [...featured, ...recent.filter(b => !ids.has(b.id))].slice(0, featured.length === 0 ? 12 : 5);
    }

    return { novedades, featuredBooks: featured, totalBooks: totalRes.count ?? 0, categoryCounts: Object.fromEntries(categoryPairs) };
  },
  ['store-snapshot'],
  { revalidate: REVALIDATE, tags: ['books'] }
);
export const getStoreSnapshot = () =>
  safe('store-snapshot', cachedStore, { novedades: [], featuredBooks: [], totalBooks: 0, categoryCounts: {} } as StoreSnapshot);

// Para el sitemap y llms.txt: solo id y fecha de los libros/autores publicados.
const cachedSitemapBooks = unstable_cache(
  async () => (ok(await supabase.from('books').select('id, created_at').eq('status', 'published'), 'sitemap-books') ?? []) as { id: string; created_at: string | null }[],
  ['sitemap-books'],
  { revalidate: 3600, tags: ['books'] }
);
export const getSitemapBooks = () => safe('sitemap-books', cachedSitemapBooks, [] as { id: string; created_at: string | null }[]);

const cachedSitemapAuthors = unstable_cache(
  async () => (ok(await supabase.from('authors').select('id, created_at'), 'sitemap-authors') ?? []) as { id: string; created_at: string | null }[],
  ['sitemap-authors'],
  { revalidate: 3600, tags: ['authors'] }
);
export const getSitemapAuthors = () => safe('sitemap-authors', cachedSitemapAuthors, [] as { id: string; created_at: string | null }[]);
