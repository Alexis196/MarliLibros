import { CheckoutResult } from '@/components/CheckoutResult';
import { TransactionalHeader, TransactionalFooter } from '@/components/TransactionalLayout';

export default function CheckoutFailurePage() {
  return (
    <>
      <TransactionalHeader step="payment" />
      <CheckoutResult status="failure" title="El pago no pudo procesarse" actionHref="/checkout" actionLabel="Reintentar pago">
        <p>Podés intentar de nuevo con otro medio de pago. Tu selección sigue en el carrito.</p>
      </CheckoutResult>
      <TransactionalFooter />
    </>
  );
}
