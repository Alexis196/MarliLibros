'use client';

import { createContext, useContext, ReactNode } from 'react';
import type { Book } from '@/components/BookCard';
import type { StoreSnapshot } from '@/lib/catalog-query';

type StoreContextValue = StoreSnapshot & { loading: boolean };

const EMPTY: StoreSnapshot = { novedades: [], featuredBooks: [], totalBooks: 0, categoryCounts: {} };

const StoreContext = createContext<StoreContextValue | null>(null);

// Los datos de la portada (novedades, destacados, conteos) los consulta el servidor una
// vez cada 5 minutos (ver getStoreSnapshot) y llegan ya resueltos desde el layout: el HTML
// inicial trae los libros (visible para buscadores/IA) y el navegador no dispara consultas.
export function StoreProvider({ children, initialData }: { children: ReactNode; initialData: StoreSnapshot | null }) {
  const data = initialData ?? EMPTY;
  return <StoreContext.Provider value={{ ...data, loading: false }}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore debe usarse dentro de <StoreProvider>');
  return ctx;
}

export type { Book };
