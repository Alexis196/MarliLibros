import Link from 'next/link';
import { type ReactNode } from 'react';

export function CheckoutResult({
  status, title, children, actionHref, actionLabel,
}: {
  status: 'success' | 'pending' | 'failure';
  title: string;
  children: ReactNode;
  actionHref: string;
  actionLabel: string;
}) {
  return (
    <main className="marli-store marli-transaction marli-result-page">
      <section className="marli-checkout-result" data-status={status}>
        <span className="marli-checkout-result-icon" aria-hidden="true">
          <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            {status === 'success' ? <path d="m5 12 4 4L19 6" /> : status === 'pending' ? <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/></> : <path d="m7 7 10 10M17 7 7 17" />}
          </svg>
        </span>
        <h1>{title}</h1>
        <div className="marli-result-copy">{children}</div>
        <Link href={actionHref} className="marli-checkout-primary">{actionLabel} <span aria-hidden="true">→</span></Link>
        {status === 'failure' && <Link href="/carrito" className="marli-text-link">Volver al carrito</Link>}
      </section>
    </main>
  );
}
