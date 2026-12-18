// Consulta del catálogo compartida por el servidor (SSR) y el cliente (BooksContext).
import { supabase } from './supabase';
import type { Book } from '@/components/BookCard';

export const BOOK_COLUMNS =
  'id, title, author_name, category, price, promotional_price, status, description, cover_url, new_until, rating, pages, year, featured, stock';
export const CATALOG_PAGE_SIZE = 20;
export const AUTHOR_COLUMNS = 'id, name, nationality, bio, photo_url, featured';

export type CatalogFilters = {
  category?: string | null;
  author?: string | null;
  novedades?: boolean;
  search?: string | null;
  sort?: 'recientes' | 'precio_asc' | 'precio_desc' | 'rating' | 'az';
};

// Una sola implementación de la consulta del catálogo: la usa el servidor (SSR de la
// primera página) y el cliente (BooksContext.searchBooks) para que nunca difieran.
export async function queryCatalog(filters: CatalogFilters, from: number, to: number) {
  let q = supabase.from('books').select(BOOK_COLUMNS, { count: 'exact' }).eq('status', 'published');
  if (filters.novedades) q = q.gt('new_until', new Date().toISOString());
  if (filters.category) q = q.eq('category', filters.category);
  if (filters.author) q = q.eq('author_name', filters.author);
  // Se quitan caracteres que rompen la sintaxis de or() de PostgREST y los comodines de ilike.
  const term = filters.search?.replace(/[,()%_*\\]/g, ' ').trim();
  if (term) q = q.or(`title.ilike.%${term}%,author_name.ilike.%${term}%`);

  switch (filters.sort) {
    case 'precio_asc': q = q.order('price', { ascending: true }); break;
    case 'precio_desc': q = q.order('price', { ascending: false }); break;
    case 'rating': q = q.order('rating', { ascending: false, nullsFirst: false }); break;
    case 'az': q = q.order('title', { ascending: true }); break;
    default: q = q.order('created_at', { ascending: false });
  }

  const { data, count, error } = await q.range(from, to);
  if (error) throw new Error(`catálogo: ${error.message}`);
  return { books: (data ?? []) as Book[], total: count ?? 0 };
}


export type StoreSnapshot = {
  novedades: Book[];
  featuredBooks: Book[];
  totalBooks: number;
  categoryCounts: Record<string, number>;
};
