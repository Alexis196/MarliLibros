'use client';

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { supabase } from '@/lib/supabase';
import type { Book } from '@/components/BookCard';
import { CATEGORY_NAMES } from '@/lib/categories';

const NOVEDADES_LIMIT = 12;
const FEATURED_LIMIT = 12;
const TTL = 5 * 60 * 1000;

// Solo las columnas que BookCard / la página de detalle realmente leen (evita traer
// cost_price, isbn, sku, tags, etc. — columnas de gestión que no se usan en la tienda).
const BOOK_COLUMNS =
  'id, title, author_name, category, price, promotional_price, status, description, cover_url, new_until, rating, pages, year, featured, stock';

type StoreData = {
  novedades: Book[];
  featuredBooks: Book[];
  totalBooks: number;
  categoryCounts: Record<string, number>;
  fetchedAt: number;
};

type StoreContextValue = {
  novedades: Book[];
  featuredBooks: Book[];
  totalBooks: number;
  categoryCounts: Record<string, number>;
  loading: boolean;
};

const StoreContext = createContext<StoreContextValue | null>(null);

// Module-level cache — survives client-side navigation (provider stays mounted in layout)
let cache: StoreData | null = null;

export function StoreProvider({ children }: { children: ReactNode }) {
  const isFresh = cache && Date.now() - cache.fetchedAt < TTL;
  const [data, setData] = useState<StoreData | null>(isFresh ? cache : null);
  const [loading, setLoading] = useState(!isFresh);

  useEffect(() => {
    if (cache && Date.now() - cache.fetchedAt < TTL) {
      setData(cache);
      setLoading(false);
      return;
    }

    const now = new Date().toISOString();

    Promise.all([
      supabase.from('books').select(BOOK_COLUMNS).eq('status', 'published').gt('new_until', now).order('created_at', { ascending: false }).limit(NOVEDADES_LIMIT),
      supabase.from('books').select(BOOK_COLUMNS).eq('status', 'published').eq('featured', true).order('created_at', { ascending: false }).limit(FEATURED_LIMIT),
      supabase.from('books').select('id', { count: 'exact', head: true }).eq('status', 'published'),
      Promise.all(
        CATEGORY_NAMES.map(name =>
          supabase
            .from('books')
            .select('id', { count: 'exact', head: true })
            .eq('status', 'published')
            .eq('category', name)
            .then(({ count }) => [name, count ?? 0] as const)
        )
      ),
    ]).then(async ([novedadesRes, featuredRes, countRes, categoryPairs]) => {
      let featured = featuredRes.data ?? [];
      if (featured.length < 5) {
        const { data: recent } = await supabase
          .from('books')
          .select(BOOK_COLUMNS)
          .eq('status', 'published')
          .order('created_at', { ascending: false })
          .limit(FEATURED_LIMIT);
        const featuredIds = new Set(featured.map(book => book.id));
        const supplemental = (recent ?? []).filter(book => !featuredIds.has(book.id));
        featured = [...featured, ...supplemental].slice(0, featured.length === 0 ? FEATURED_LIMIT : 5);
      }

      const newData: StoreData = {
        novedades: novedadesRes.data ?? [],
        featuredBooks: featured,
        totalBooks: countRes.count ?? 0,
        categoryCounts: Object.fromEntries(categoryPairs),
        fetchedAt: Date.now(),
      };
      cache = newData;
      setData(newData);
      setLoading(false);
    });
  }, []);

  return (
    <StoreContext.Provider
      value={{
        novedades: data?.novedades ?? [],
        featuredBooks: data?.featuredBooks ?? [],
        totalBooks: data?.totalBooks ?? 0,
        categoryCounts: data?.categoryCounts ?? {},
        loading,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore debe usarse dentro de <StoreProvider>');
  return ctx;
}
