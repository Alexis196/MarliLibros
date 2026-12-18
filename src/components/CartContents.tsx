'use client';

import Image from 'next/image';
import Link from 'next/link';
import { type CartItem, useCart } from '@/contexts/CartContext';
import { formatPrice } from '@/lib/format';

export function CartEmptyState({ onExplore }: { onExplore?: () => void }) {
  return (
    <div className="marli-cart-empty">
      <Image src="/categories/autoayuda.webp" alt="" width={360} height={360} className="marli-cart-empty-art" />
      <h2>Tu próxima lectura te espera</h2>
      <p>Tu carrito está vacío. Explorá el catálogo y elegí tu próxima historia.</p>
      <Link href="/catalogo" onClick={onExplore} className="marli-checkout-primary">Explorar catálogo <span aria-hidden="true">→</span></Link>
    </div>
  );
}

export function CartItemRow({ item, onNavigate }: { item: CartItem; onNavigate?: () => void }) {
  const { liveStock, updateQuantity, removeItem } = useCart();
  const stock = liveStock[item.bookId];
  const noStock = stock === 0;
  const atCap = typeof stock === 'number' && item.quantity >= stock;

  return (
    <article className="marli-cart-item">
      <Link href={`/libro/${item.bookId}`} onClick={onNavigate} className="marli-cart-cover" aria-label={`Ver ${item.title}`}>
        {item.cover_url && <img src={item.cover_url} alt="" className={noStock ? 'opacity-50' : ''} loading="lazy" />}
      </Link>
      <div className="marli-cart-item-info">
        <Link href={`/libro/${item.bookId}`} onClick={onNavigate} className="marli-cart-item-title">{item.title}</Link>
        <p className="marli-cart-item-author">{item.author_name}</p>
        <p className="marli-cart-unit-price">{formatPrice(item.price)} c/u</p>
        {noStock ? (
          <p className="marli-stock-warning">Sin stock. Quitalo para continuar.</p>
        ) : typeof stock === 'number' && stock < item.quantity ? (
          <p className="marli-stock-warning">Solo quedan {stock} unidades.</p>
        ) : null}
        <div className="marli-cart-item-controls">
          <div className="marli-quantity-control">
            <button type="button" onClick={() => updateQuantity(item.bookId, item.quantity - 1)} aria-label={`Restar cantidad de ${item.title}`}>−</button>
            <span aria-live="polite">{item.quantity}</span>
            <button type="button" onClick={() => updateQuantity(item.bookId, item.quantity + 1)} disabled={atCap} aria-label={`Sumar cantidad de ${item.title}`}>+</button>
          </div>
          <span className="marli-cart-line-total">{formatPrice(item.price * item.quantity)}</span>
        </div>
      </div>
      <button type="button" onClick={() => removeItem(item.bookId)} className="marli-cart-remove" aria-label={`Quitar ${item.title} del carrito`}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
          <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5m4-5v5" />
        </svg>
      </button>
    </article>
  );
}
