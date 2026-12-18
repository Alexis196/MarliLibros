'use client';

import { createContext, useContext, useCallback, ReactNode } from 'react';
import { supabase } from '@/lib/supabase';
import type { Book } from '@/components/BookCard';

const TTL = 5 * 60 * 1000;

import { BOOK_COLUMNS, queryCatalog, type CatalogFilters } from '@/lib/catalog-query';

export type BookReview = { id: string; reviewer_name: string; rating: number; comment: string | null; created_at: string };

type Cached<T> = { data: T; fetchedAt: number };

function isStale<T>(entry: Cached<T> | undefined): boolean {
  return !entry || Date.now() - entry.fetchedAt > TTL;
}

// Module-level caches — all keyed so they survive navigation
const singleCache = new Map<string, Cached<Book>>();
const relatedCache = new Map<string, Cached<Book[]>>();
const authorCache = new Map<string, Cached<Book[]>>();

type BooksContextValue = {
  /** Fetch a single book by id (cache-first). */
  getBook: (id: string) => Promise<Book | null>;
  /** Fetch multiple books by id (cache-first, only fetches misses). */
  getBooks: (ids: string[]) => Promise<Book[]>;
  /** Fetch related books by category, excluding the given id. */
  getRelatedBooks: (category: string, excludeId: string) => Promise<Book[]>;
  /** Fetch all books for an author (cache-first). */
  getBooksByAuthor: (authorName: string) => Promise<Book[]>;
  /** Una página del catálogo con filtros/orden (misma consulta que usa el servidor). */
  searchBooks: (filters: CatalogFilters, from: number, to: number) => Promise<{ books: Book[]; total: number }>;
  /** Stock actual (sin cache) de varios libros: lo usa el carrito antes de dejar sumar cantidad. */
  getStock: (ids: string[]) => Promise<Record<string, number | null>>;
  /** Reseñas de un libro (sin cache: se vuelve a pedir después de publicar una). */
  getReviews: (bookId: string) => Promise<BookReview[]>;
  /** Guarda en cache libros que el servidor ya trajo, para que otras pantallas no los vuelvan a pedir. */
  seedBooks: (books: Book[]) => void;
  /** Manually update a cached book (e.g., after a stock change). */
  invalidateBook: (id: string) => void;
};

const BooksContext = createContext<BooksContextValue | null>(null);

export function BooksProvider({ children }: { children: ReactNode }) {
  const getBook = useCallback(async (id: string): Promise<Book | null> => {
    const cached = singleCache.get(id);
    if (!isStale(cached)) return cached!.data;
    const { data } = await supabase.from('books').select(BOOK_COLUMNS).eq('id', id).eq('status', 'published').maybeSingle();
    if (data) singleCache.set(id, { data: data as Book, fetchedAt: Date.now() });
    return (data as Book | null) ?? null;
  }, []);

  const getBooks = useCallback(async (ids: string[]): Promise<Book[]> => {
    if (ids.length === 0) return [];
    const now = Date.now();
    const hits: Book[] = [];
    const misses: string[] = [];

    for (const id of ids) {
      const c = singleCache.get(id);
      if (!isStale(c)) hits.push(c!.data);
      else misses.push(id);
    }

    if (misses.length > 0) {
      const { data } = await supabase.from('books').select(BOOK_COLUMNS).in('id', misses).eq('status', 'published');
      for (const b of (data ?? []) as Book[]) {
        singleCache.set(b.id, { data: b, fetchedAt: now });
        hits.push(b);
      }
    }

    return hits;
  }, []);

  const getRelatedBooks = useCallback(async (category: string, excludeId: string): Promise<Book[]> => {
    const key = `${category}:${excludeId}`;
    const cached = relatedCache.get(key);
    if (!isStale(cached)) return cached!.data;
    const { data } = await supabase
      .from('books')
      .select(BOOK_COLUMNS)
      .eq('status', 'published')
      .eq('category', category)
      .neq('id', excludeId)
      .limit(6);
    const books = (data ?? []) as Book[];
    relatedCache.set(key, { data: books, fetchedAt: Date.now() });
    return books;
  }, []);

  const getBooksByAuthor = useCallback(async (authorName: string): Promise<Book[]> => {
    const cached = authorCache.get(authorName);
    if (!isStale(cached)) return cached!.data;
    const { data } = await supabase
      .from('books')
      .select(BOOK_COLUMNS)
      .eq('status', 'published')
      .eq('author_name', authorName)
      .order('created_at', { ascending: false });
    const books = (data ?? []) as Book[];
    authorCache.set(authorName, { data: books, fetchedAt: Date.now() });
    // Populate single-book cache as a side effect
    for (const b of books) {
      if (isStale(singleCache.get(b.id))) {
        singleCache.set(b.id, { data: b, fetchedAt: Date.now() });
      }
    }
    return books;
  }, []);

  const searchBooks = useCallback(async (filters: CatalogFilters, from: number, to: number) => {
    let result: { books: Book[]; total: number };
    try {
      result = await queryCatalog(filters, from, to);
    } catch (err) {
      console.error('searchBooks', err);
      return { books: [], total: 0 };
    }
    for (const bk of result.books) singleCache.set(bk.id, { data: bk, fetchedAt: Date.now() });
    return result;
  }, []);

  const getStock = useCallback(async (ids: string[]) => {
    if (ids.length === 0) return {};
    const { data } = await supabase.from('books').select('id, stock').in('id', ids);
    return Object.fromEntries((data ?? []).map(r => [r.id as string, r.stock as number | null]));
  }, []);

  const getReviews = useCallback(async (bookId: string): Promise<BookReview[]> => {
    const { data } = await supabase
      .from('reviews')
      .select('id, reviewer_name, rating, comment, created_at')
      .eq('book_id', bookId)
      .order('created_at', { ascending: false })
      .limit(50);
    return (data ?? []) as BookReview[];
  }, []);

  const seedBooks = useCallback((books: Book[]) => {
    const now = Date.now();
    for (const bk of books) if (isStale(singleCache.get(bk.id))) singleCache.set(bk.id, { data: bk, fetchedAt: now });
  }, []);

  const invalidateBook = useCallback((id: string) => {
    singleCache.delete(id);
    // Also clear related/author caches since they may contain this book
    relatedCache.clear();
    authorCache.clear();
  }, []);

  return (
    <BooksContext.Provider value={{ getBook, getBooks, getRelatedBooks, getBooksByAuthor, searchBooks, getStock, getReviews, seedBooks, invalidateBook }}>
      {children}
    </BooksContext.Provider>
  );
}

export function useBooks() {
  const ctx = useContext(BooksContext);
  if (!ctx) throw new Error('useBooks debe usarse dentro de <BooksProvider>');
  return ctx;
}
