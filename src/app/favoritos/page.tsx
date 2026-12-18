'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import { useFavorites } from '@/contexts/FavoritesContext';
import { useBooks } from '@/contexts/BooksContext';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { BookCard, type Book } from '@/components/BookCard';

export default function FavoritosPage() {
  const { favoriteIds } = useFavorites();
  const { getBooks } = useBooks();
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (favoriteIds.length === 0) {
      setBooks([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    let active = true;
    getBooks(favoriteIds).then(fetched => {
      if (!active) return;
      const byId = new Map(fetched.map(b => [b.id, b]));
      // Keep the order consistent with favoriteIds
      setBooks(favoriteIds.map(id => byId.get(id)).filter(Boolean) as Book[]);
      setLoading(false);
    });
    return () => { active = false; };
  }, [favoriteIds, getBooks]);

  return (
    <>
      <Navbar />
      <main className="marli-store marli-favorites">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-11">
          <nav aria-label="Ruta de navegación" className="flex items-center gap-2 mb-5 text-sm">
            <Link href="/" className="marli-text-link">Inicio</Link>
            <span className="text-[#B0B9B2]" aria-hidden="true">/</span>
            <span className="text-[#647570]" aria-current="page">Favoritos</span>
          </nav>

          <header className="marli-favorites-header">
            <div>
              <h1 className="marli-catalog-title">Tus favoritos</h1>
              <p className="marli-favorites-description">Un rincón para las historias que querés volver a encontrar.</p>
            </div>
            {!loading && books.length > 0 && (
              <span className="marli-result-count">{books.length} {books.length === 1 ? 'libro guardado' : 'libros guardados'}</span>
            )}
          </header>

          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5" aria-label="Cargando favoritos" aria-busy="true">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="marli-favorite-skeleton animate-pulse" />
              ))}
            </div>
          ) : books.length === 0 ? (
            <section className="marli-favorites-empty">
              <div className="marli-favorites-art">
                <Image src="/categories/romance.webp" alt="" width={360} height={360} sizes="(min-width: 768px) 290px, 200px" />
              </div>
              <div className="marli-favorites-copy">
                <h2>Guardá las historias<br /><em>que te enamoran.</em></h2>
                <p>Todavía no tenés favoritos. Tocá el corazón en cualquier libro para guardarlo acá.</p>
                <Link href="/catalogo" className="marli-favorites-action">
                  Explorar catálogo <span aria-hidden="true">→</span>
                </Link>
              </div>
            </section>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
                {books.map(book => <BookCard key={book.id} book={book} />)}
              </div>
              <div className="mt-8">
                <Link href="/catalogo" className="marli-text-link">Seguir explorando el catálogo →</Link>
              </div>
            </>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
