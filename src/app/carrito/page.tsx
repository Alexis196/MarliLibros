'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useCart } from '@/contexts/CartContext';
import { TransactionalHeader, TransactionalFooter } from '@/components/TransactionalLayout';
import { CartEmptyState, CartItemRow } from '@/components/CartContents';
import { formatPrice } from '@/lib/format';

export default function CarritoPage() {
  const { items, hydrated, totalPrice, totalItems, liveStock, refreshStock } = useCart();
  const hasStockIssue = items.some(i => {
    const stock = liveStock[i.bookId];
    return typeof stock === 'number' && i.quantity > stock;
  });

  useEffect(() => { refreshStock(); }, [refreshStock]);

  return (
    <>
      <TransactionalHeader step="cart" />
      <main className="marli-store marli-transaction">
        <div className="marli-transaction-container">
          <div className="marli-transaction-heading">
            <h1>Tu carrito</h1>
            <p>{hydrated ? totalItems : '…'} {totalItems === 1 ? 'libro seleccionado' : 'libros seleccionados'}</p>
          </div>
          {!hydrated ? (
            <div className="marli-checkout-panel"><div className="marli-cart-loading" role="status">Cargando tu carrito…</div></div>
          ) : items.length === 0 ? (
            <div className="marli-checkout-panel"><CartEmptyState /></div>
          ) : (
            <div className="marli-checkout-grid">
              <section className="marli-checkout-panel marli-cart-list">
                <div className="marli-panel-heading"><h2>Tu selección</h2><span>{totalItems} {totalItems === 1 ? 'unidad' : 'unidades'}</span></div>
                {items.map(item => <CartItemRow key={item.bookId} item={item} />)}
                <Link href="/catalogo" className="marli-text-link inline-block mt-5">← Seguir explorando</Link>
              </section>
              <aside className="marli-checkout-panel marli-checkout-summary">
                <h2>Resumen del pedido</h2>
                <div className="marli-summary-line"><span>Subtotal</span><span>{formatPrice(totalPrice)}</span></div>
                <div className="marli-summary-line"><span>Envío</span><span>A calcular</span></div>
                <div className="marli-summary-total"><span>Total estimado</span><strong>{formatPrice(totalPrice)}</strong></div>
                {hasStockIssue && <p className="marli-stock-warning" role="alert">Ajustá las cantidades marcadas para continuar.</p>}
                <Link href="/checkout" onClick={e => { if (hasStockIssue) e.preventDefault(); }} aria-disabled={hasStockIssue} className="marli-checkout-primary w-full">
                  Continuar al pago <span aria-hidden="true">→</span>
                </Link>
                <p className="marli-checkout-note">Vas a elegir la forma de entrega y el medio de pago en el siguiente paso.</p>
              </aside>
            </div>
          )}
        </div>
      </main>
      <TransactionalFooter />
    </>
  );
}
