'use client';

import Link from 'next/link';
import { useCart } from '@/contexts/CartContext';
import { useFavorites } from '@/contexts/FavoritesContext';
import { formatPrice } from '@/lib/format';
import { effectivePrice, hasPromo } from '@/lib/pricing';

export type Book = {
  id: string;
  title: string;
  author_name: string;
  category: string;
  price: number;
  promotional_price?: number | null;
  status?: string;
  description?: string;
  cover_url?: string;
  new_until?: string;
  rating?: number;
  pages?: number;
  year?: number;
  featured?: boolean;
  stock?: number | null;
};

function CartIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" />
      <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
    </svg>
  );
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill={filled ? '#C8A86B' : 'none'} stroke={filled ? '#C8A86B' : 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  );
}

function RatingStars({ rating }: { rating: number }) {
  const rounded = Math.round(rating);
  return (
    <p className="text-[10px] mb-1.5 tracking-tight">
      <span style={{ color: '#C8A86B' }}>{'★'.repeat(rounded)}</span>
      <span className="text-gray-300">{'★'.repeat(5 - rounded)}</span>
      <span className="text-gray-400 ml-1">{rating.toFixed(1)}</span>
    </p>
  );
}

export function BookCard({ book }: { book: Book }) {
  const { addItem } = useCart();
  const { isFavorite, toggleFavorite } = useFavorites();
  const now = new Date().toISOString();
  const isNew = book.new_until && book.new_until > now;
  const outOfStock = book.stock === 0;
  const lowStock = typeof book.stock === 'number' && book.stock > 0 && book.stock <= 3;
  const favorited = isFavorite(book.id);

  return (
    <div className="marli-book-card group">
      <div className="relative">
        <Link href={`/libro/${book.id}`} className="block">
        <div className="marli-book-cover relative w-full" style={{ paddingTop: '125%' }}>
          {book.cover_url ? (
            <img
              src={book.cover_url}
              alt={book.title}
              loading="lazy"
              className={`absolute inset-0 w-full h-full object-contain group-hover:scale-[1.02] transition-transform duration-300 ${outOfStock ? 'opacity-50' : ''}`}
            />
          ) : (
            <div className="absolute inset-0" style={{ background: 'linear-gradient(145deg, #345457, #587F82)' }} />
          )}
          {isNew && !outOfStock && (
            <span
              className="absolute top-2 left-2 text-white text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wide"
              style={{ backgroundColor: '#587F82' }}
            >
              Nuevo
            </span>
          )}
          {outOfStock && (
            <span className="absolute top-2 left-2 text-white text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wide bg-gray-500">
              Sin stock
            </span>
          )}
          {lowStock && (
            <span className="absolute top-2 left-2 text-white text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wide" style={{ backgroundColor: '#C8A86B' }}>
              Últimas unidades
            </span>
          )}
        </div>
      </Link>
          <button
            onClick={() => toggleFavorite(book.id)}
            aria-pressed={favorited}
            aria-label={favorited ? 'Quitar de favoritos' : 'Agregar a favoritos'}
            className="absolute top-2 right-2 z-10 w-8 h-8 rounded-full bg-white/90 flex items-center justify-center cursor-pointer hover:scale-110 transition-transform duration-200"
          >
            <HeartIcon filled={favorited} />
          </button>
      </div>
      <div className="marli-book-info">
        <Link
          href={`/libro/${book.id}`}
          className="marli-book-title"
        >
          {book.title}
        </Link>
        <Link
          href={`/catalogo?autor=${encodeURIComponent(book.author_name)}`}
          className="text-sm text-[#647570] mb-1.5 hover:text-[#28494B] transition-colors block"
        >
          {book.author_name}
        </Link>
        <p className="text-[10px] font-semibold uppercase tracking-wide mb-1" style={{ color: '#55776B' }}>{book.category}</p>
        {book.rating ? <RatingStars rating={book.rating} /> : null}
        <div className="mt-auto pt-2 flex flex-col gap-2">
          <span className="text-base font-bold" style={{ color: '#345457' }}>
            {hasPromo(book) && (
              <span className="text-[11px] font-normal text-gray-400 line-through mr-1.5">{formatPrice(book.price)}</span>
            )}
            {formatPrice(effectivePrice(book))}
          </span>
          <button
            onClick={() => addItem(book)}
            disabled={outOfStock}
            aria-label="Agregar al carrito"
            className="marli-add-cart"
          >
            <CartIcon /> <span>{outOfStock ? 'Sin stock' : 'Agregar al carrito'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
