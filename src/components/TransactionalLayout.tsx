import Link from 'next/link';

type PurchaseStep = 'cart' | 'payment' | 'confirmation';

export function TransactionalHeader({ step }: { step?: PurchaseStep }) {
  return (
    <header className="marli-transaction-header">
      <div className="marli-transaction-header-inner">
        <Link href="/" aria-label="Marli Libros, inicio" className="shrink-0">
          <div role="img" aria-label="Marli Libros" className="marli-transaction-logo" />
        </Link>
        {step && (
          <nav className="marli-purchase-steps" aria-label="Progreso de compra">
            {([
              { key: 'cart', label: 'Carrito' },
              { key: 'payment', label: 'Datos y pago' },
              { key: 'confirmation', label: 'Confirmación' },
            ] as const).map((item, index) => {
              const active = step === item.key;
              const passed = step === 'confirmation' && item.key !== 'confirmation' || step === 'payment' && item.key === 'cart';
              return (
                <span key={item.key} className="marli-purchase-step" data-current={active || undefined} data-done={passed || undefined} aria-current={active ? 'step' : undefined}>
                  <span className="marli-step-number">{passed ? '✓' : index + 1}</span>
                  {item.key === 'cart' && step === 'payment' ? <Link href="/carrito">{item.label}</Link> : <span>{item.label}</span>}
                </span>
              );
            })}
          </nav>
        )}
        <Link href="/catalogo" className="marli-transaction-back">← Seguir comprando</Link>
      </div>
    </header>
  );
}

export function TransactionalFooter() {
  return (
    <footer className="marli-transaction-footer mt-auto">
      <div className="marli-transaction-footer-inner">
        <p>© 2026 Marli Libros. Todos los derechos reservados.</p>
        <Link href="/contacto">Contacto</Link>
      </div>
    </footer>
  );
}
