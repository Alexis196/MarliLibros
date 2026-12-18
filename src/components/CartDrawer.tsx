'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { useCart } from '@/contexts/CartContext';
import { formatPrice } from '@/lib/format';
import { CartEmptyState, CartItemRow } from './CartContents';

export function CartDrawer() {
  const { items, isDrawerOpen, closeDrawer, totalPrice, totalItems, liveStock } = useCart();
  const closeButton = useRef<HTMLButtonElement>(null);
  const hasStockIssue = items.some(i => {
    const stock = liveStock[i.bookId];
    return typeof stock === 'number' && i.quantity > stock;
  });

  useEffect(() => {
    if (!isDrawerOpen) return;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButton.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, [isDrawerOpen]);

  return (
    <>
      <div onClick={closeDrawer} className={`marli-cart-backdrop fixed inset-0 z-[100] transition-opacity duration-300 ${isDrawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`} />
      <aside
        className={`marli-cart-drawer fixed top-0 right-0 h-full w-full sm:w-[460px] z-[101] flex flex-col transition-transform duration-300 ${isDrawerOpen ? 'translate-x-0' : 'translate-x-full'}`}
        role={isDrawerOpen ? 'dialog' : undefined}
        aria-modal={isDrawerOpen || undefined}
        aria-label="Tu carrito"
        aria-hidden={!isDrawerOpen}
        inert={!isDrawerOpen}
        onKeyDown={e => {
          if (e.key === 'Escape') closeDrawer();
          if (e.key !== 'Tab') return;
          const focusable = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('a[href]:not([aria-disabled="true"]),button:not(:disabled)'));
          const first = focusable[0];
          const last = focusable.at(-1);
          if (!first || !last) return;
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }}
      >
        <header className="marli-cart-drawer-header">
          <div>
            <h2>Tu carrito</h2>
            <p>{totalItems} {totalItems === 1 ? 'libro' : 'libros'}</p>
          </div>
          <button ref={closeButton} onClick={closeDrawer} aria-label="Cerrar carrito" className="marli-cart-close">×</button>
        </header>

        {items.length === 0 ? (
          <CartEmptyState onExplore={closeDrawer} />
        ) : (
          <>
            <div className="marli-cart-drawer-list">
              {items.map(item => <CartItemRow key={item.bookId} item={item} onNavigate={closeDrawer} />)}
            </div>
            <div className="marli-cart-drawer-footer">
              <div className="marli-summary-total"><span>Subtotal</span><strong>{formatPrice(totalPrice)}</strong></div>
              <p className="marli-checkout-note">El costo de envío se calcula al finalizar la compra.</p>
              {hasStockIssue && <p className="marli-stock-warning" role="alert">Ajustá las cantidades marcadas para continuar.</p>}
              <Link href="/checkout" onClick={e => { if (hasStockIssue) e.preventDefault(); else closeDrawer(); }} aria-disabled={hasStockIssue} tabIndex={hasStockIssue ? -1 : undefined} className="marli-checkout-primary w-full">Finalizar compra <span aria-hidden="true">→</span></Link>
              <Link href="/carrito" onClick={closeDrawer} className="marli-checkout-secondary w-full">Ver carrito</Link>
            </div>
          </>
        )}
      </aside>
    </>
  );
}
