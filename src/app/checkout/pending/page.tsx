import { CheckoutResult } from '@/components/CheckoutResult';
import { TransactionalHeader, TransactionalFooter } from '@/components/TransactionalLayout';
import { ClearCartOnMount } from '@/components/ClearCartOnMount';

export default async function CheckoutPendingPage({ searchParams }: { searchParams: Promise<{ method?: string }> }) {
  const { method } = await searchParams;
  const isCash = method === 'cash';

  return (
    <>
      <TransactionalHeader step="confirmation" />
      <ClearCartOnMount />
      <CheckoutResult status="pending" title={isCash ? '¡Pedido registrado!' : 'Tu pago está siendo procesado'} actionHref="/catalogo" actionLabel="Seguir explorando">
        <p>{isCash
          ? 'Te vamos a contactar por WhatsApp para coordinar la entrega. Si te queda más cómodo, te pasamos el alias del negocio para pagar por transferencia.'
          : 'Esto puede tardar unos minutos. En cuanto se confirme, te enviamos un email con los detalles de tu compra.'}</p>
      </CheckoutResult>
      <TransactionalFooter />
    </>
  );
}
