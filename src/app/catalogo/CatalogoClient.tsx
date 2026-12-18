'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useBooks } from '@/contexts/BooksContext';
import { CATALOG_PAGE_SIZE, type CatalogFilters } from '@/lib/catalog-query';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { BookCard, type Book } from '@/components/BookCard';
import { CATEGORY_NAMES as ALL_CATEGORIES } from '@/lib/categories';

// ─── Icons ────────────────────────────────────────────────────────────────────

function SearchIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
    </svg>
  );
}

function FilterIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
    </svg>
  );
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function SkeletonCard() {
  return (
    <div className="bg-white overflow-hidden animate-pulse border border-black/5" style={{ borderRadius: '18px', boxShadow: '0 8px 24px rgba(52,84,87,0.06)' }}>
      <div style={{ paddingTop: '125%', backgroundColor: '#E5ECE8' }} />
      <div className="p-3.5 space-y-2.5">
        <div className="h-3 rounded w-3/4" style={{ backgroundColor: '#E5ECE8' }} />
        <div className="h-3 rounded w-1/2" style={{ backgroundColor: '#EFEAE0' }} />
        <div className="h-4 rounded w-1/3 mt-2" style={{ backgroundColor: '#E5ECE8' }} />
      </div>
    </div>
  );
}

const PAGE_SIZE = CATALOG_PAGE_SIZE;

// ─── Page ─────────────────────────────────────────────────────────────────────

export type CatalogoInitial = {
  books: Book[];
  total: number;
  category: string | null;
  author: string | null;
  novedades: boolean;
  search: string;
};

export function CatalogoClient({ initial }: { initial: CatalogoInitial }) {
  const { searchBooks } = useBooks();
  // La primera página y los filtros de la URL llegan resueltos desde el servidor (SSR).
  const [books, setBooks] = useState<Book[]>(initial.books);
  const [totalCount, setTotalCount] = useState(initial.total);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(0);
  const skipFirstFetch = useRef(true);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(initial.category);
  const [showNovedades, setShowNovedades] = useState(initial.novedades);
  const [search, setSearch] = useState(initial.search);
  const [debouncedSearch, setDebouncedSearch] = useState(initial.search);
  const [selectedAuthor, setSelectedAuthor] = useState<string | null>(initial.author);
  const [sortBy, setSortBy] = useState<'recientes' | 'precio_asc' | 'precio_desc' | 'rating' | 'az'>('recientes');

  // Debounce de la búsqueda para no disparar una query por cada tecla
  useEffect(() => {
    const t = setTimeout(() => {
      setPage(0);
      setDebouncedSearch(search.trim());
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const filters: CatalogFilters = {
    category: selectedCategory,
    author: selectedAuthor,
    novedades: showNovedades,
    search: debouncedSearch,
    sort: sortBy,
  };

  const buildQuery = (from: number, to: number) => searchBooks(filters, from, to);

  // Fetch (primera página) cada vez que cambian los filtros/orden
  useEffect(() => {
    // La primera render ya trae la página 0 resuelta desde el servidor: no se repite la consulta.
    if (skipFirstFetch.current) {
      skipFirstFetch.current = false;
      return;
    }
    setLoading(true);
    buildQuery(0, PAGE_SIZE - 1).then(({ books: rows, total }) => {
      setBooks(rows);
      setTotalCount(total);
      setLoading(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCategory, showNovedades, selectedAuthor, debouncedSearch, sortBy]);

  const loadMore = () => {
    const nextPage = page + 1;
    setLoadingMore(true);
    buildQuery(nextPage * PAGE_SIZE, nextPage * PAGE_SIZE + PAGE_SIZE - 1).then(({ books: rows }) => {
      setBooks(prev => [...prev, ...rows]);
      setPage(nextPage);
      setLoadingMore(false);
    });
  };

  const hasMore = books.length < totalCount;

  const pageTitle = selectedAuthor
    ? `Libros de ${selectedAuthor}`
    : showNovedades
    ? 'Novedades'
    : selectedCategory
    ? selectedCategory
    : 'Catálogo completo';

  const selectCategory = (cat: string | null) => {
    setLoading(true);
    setPage(0);
    setSelectedCategory(cat);
    setShowNovedades(false);
    setSelectedAuthor(null);
  };

  const selectNovedades = () => {
    setLoading(true);
    setPage(0);
    setShowNovedades(true);
    setSelectedCategory(null);
    setSelectedAuthor(null);
  };

  const selectAll = () => {
    setLoading(true);
    setPage(0);
    setSelectedCategory(null);
    setShowNovedades(false);
    setSelectedAuthor(null);
  };

  return (
    <>
      <Navbar />
      <main className="marli-store marli-catalog min-h-screen">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">

          {/* Breadcrumb */}
          <div className="flex items-center gap-2 mb-4 text-sm">
            <Link href="/" className="text-gray-400 hover:text-[#345457] transition-colors duration-300">Inicio</Link>
            <span className="text-gray-300">/</span>
            <span className="font-medium text-gray-500">{pageTitle}</span>
          </div>

          {/* Panel de filtros */}
          <div
            className="marli-filter-panel mb-6 sm:mb-8"

          >
            {/* Título + contador */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <h1
                className="marli-catalog-title"
                style={{ color: '#345457', fontFamily: 'var(--font-playfair)' }}
              >
                {pageTitle}
              </h1>
              <span
                className="marli-result-count"

              >
                {loading ? 'Cargando…' : `${totalCount} ${totalCount === 1 ? 'título encontrado' : 'títulos encontrados'}`}
              </span>
            </div>

            <p className="text-sm sm:text-base text-[#647570] mb-5">Descubrí todos nuestros títulos y encontrá tu próxima gran lectura.</p>
            {/* Search bar + orden */}
            <div className="mb-4 flex flex-col sm:flex-row gap-3">
              <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 transition-all duration-300 focus-within:border-[#345457] focus-within:shadow-[0_0_0_3px_rgba(52,84,87,0.08)] flex-1">
                <span className="text-gray-400"><SearchIcon /></span>
                <input
                  type="text"
                  placeholder="Buscar por título o autor..." aria-label="Buscar por título o autor"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="flex-1 py-2.5 text-sm outline-none bg-transparent text-gray-700 placeholder-gray-400"
                />
                {search && (
                  <button onClick={() => setSearch('')} className="text-gray-300 hover:text-gray-500 text-xs cursor-pointer">✕</button>
                )}
              </div>
              <select
                value={sortBy} aria-label="Ordenar libros"
                onChange={e => { setLoading(true); setPage(0); setSortBy(e.target.value as typeof sortBy); }}
                className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700 outline-none transition-all duration-300 focus:border-[#345457] cursor-pointer sm:w-auto"
              >
                <option value="recientes">Más recientes</option>
                <option value="precio_asc">Precio: menor a mayor</option>
                <option value="precio_desc">Precio: mayor a menor</option>
                <option value="rating">Mejor calificados</option>
                <option value="az">Alfabético (A-Z)</option>
              </select>
            </div>

            {/* Filter pills */}
            <div className="flex flex-wrap gap-2">
              <button
                onClick={selectAll}
                className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-medium border transition-colors duration-300 ${
                  !selectedCategory && !showNovedades
                    ? 'bg-[#345457] text-white border-[#345457]'
                    : 'bg-white text-gray-500 border-gray-200 hover:bg-[rgba(52,84,87,0.08)] hover:border-[#345457]/30 hover:text-[#345457]'
                }`}
              >
                <FilterIcon /> Todos
              </button>
              <button
                onClick={selectNovedades}
                className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-colors duration-300 ${
                  showNovedades
                    ? 'bg-[#345457] text-white border-[#345457]'
                    : 'bg-white text-gray-500 border-gray-200 hover:bg-[rgba(52,84,87,0.08)] hover:border-[#345457]/30 hover:text-[#345457]'
                }`}
              >
                ✦ Novedades
              </button>
              {ALL_CATEGORIES.map(cat => (
                <button
                  key={cat}
                  onClick={() => selectCategory(cat === selectedCategory ? null : cat)}
                  className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-colors duration-300 ${
                    selectedCategory === cat
                      ? 'bg-[#345457] text-white border-[#345457]'
                      : 'bg-white text-gray-500 border-gray-200 hover:bg-[rgba(52,84,87,0.08)] hover:border-[#345457]/30 hover:text-[#345457]'
                  }`}
                >
                  {cat}
                </button>
              ))}
              {selectedAuthor && (
                <button
                  onClick={() => { setLoading(true); setPage(0); setSelectedAuthor(null); }}
                  className="flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-medium border transition-colors duration-300"
                  style={{ backgroundColor: '#C8A86B', color: '#345457', borderColor: '#C8A86B' }}
                >
                  {selectedAuthor} ✕
                </button>
              )}
            </div>
          </div>

          {/* Panel de productos */}
          <div
            className="marli-product-grid"

          >
            {loading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
                {Array.from({ length: 10 }).map((_, i) => <SkeletonCard key={i} />)}
              </div>
            ) : books.length === 0 ? (
              <div className="text-center py-24">
                <p className="text-4xl mb-4">📚</p>
                <p className="text-gray-500 text-lg font-medium mb-2">Sin resultados</p>
                <p className="text-sm text-gray-400 mb-6">Probá con otra categoría o término de búsqueda.</p>
                <button
                  onClick={selectAll}
                  className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white hover:opacity-90 transition-opacity"
                  style={{ backgroundColor: '#345457' }}
                >
                  Ver todos los libros
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
                  {books.map(book => <BookCard key={book.id} book={book} />)}
                </div>
                {hasMore && (
                  <div className="flex justify-center mt-8">
                    <button
                      onClick={loadMore}
                      disabled={loadingMore}
                      className="px-6 py-2.5 rounded-xl text-sm font-semibold border cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed transition-colors duration-300"
                      style={{ color: '#345457', borderColor: '#345457' }}
                    >
                      {loadingMore ? 'Cargando…' : 'Cargar más'}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
