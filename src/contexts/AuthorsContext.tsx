'use client';

import { createContext, useContext, useMemo, ReactNode } from 'react';
import { supabase } from '@/lib/supabase';
import { AUTHOR_COLUMNS } from '@/lib/catalog-query';

export type Author = {
  id: string;
  name: string;
  nationality?: string;
  bio?: string;
  photo_url?: string;
  featured?: boolean;
};

type AuthorsContextValue = {
  authors: Author[];
  loading: boolean;
  getAuthorById: (id: string) => Author | null;
};

const AuthorsContext = createContext<AuthorsContextValue | null>(null);

// La lista de autores la consulta el servidor (getAllAuthors, cacheada 5 min) y llega
// resuelta desde el layout: sin consultas ni "cargando" en el navegador.
export function AuthorsProvider({ children, initialAuthors }: { children: ReactNode; initialAuthors: Author[] }) {
  const value = useMemo<AuthorsContextValue>(() => {
    const byId = new Map(initialAuthors.map(a => [a.id, a]));
    return { authors: initialAuthors, loading: false, getAuthorById: id => byId.get(id) ?? null };
  }, [initialAuthors]);

  return <AuthorsContext.Provider value={value}>{children}</AuthorsContext.Provider>;
}

export function useAuthors() {
  const ctx = useContext(AuthorsContext);
  if (!ctx) throw new Error('useAuthors debe usarse dentro de <AuthorsProvider>');
  return ctx;
}

/** Trae un autor puntual de la base (solo si no estaba en la lista del contexto). */
export async function fetchAuthorById(id: string): Promise<Author | null> {
  const { data } = await supabase.from('authors').select(AUTHOR_COLUMNS).eq('id', id).maybeSingle();
  return (data as Author | null) ?? null;
}
