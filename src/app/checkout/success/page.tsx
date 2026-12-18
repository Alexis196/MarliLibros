import { CheckoutResult } from '@/components/CheckoutResult';
import { formatPrice } from '@/lib/format';
import { TransactionalHeader, TransactionalFooter } from '@/components/TransactionalLayout';
import { ClearCartOnMount } from '@/components/ClearCartOnMount';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { mpPayment } from '@/lib/mercadopago';
import { finalizeApprovedOrder } from '@/lib/order-fulfillment';
import { paymentMatchesOrder } from '@/lib/mp-verify';

async function getOrder(orderId: string | undefined, paymentId: string | undefined) {
  if (!orderId) return null;
  try {
    const { data } = await supabaseAdmin
      .from('orders')
      .select('id, status, customer_name, total_amount')
      .eq('id', orderId)
      .single();
    if (!data) return null;

    // Al volver de Checkout Pro, MP agrega payment_id a la back_url. Si el webhook
    // todavía no llegó (o no existe, p. ej. en localhost), conciliamos acá mismo
    // consultando el pago directo a la API — nunca confiamos en el status de la URL.
    if (data.status === 'pending' && paymentId) {
      try {
        const payment = await mpPayment.get({ id: paymentId });
        if (payment.external_reference === orderId && payment.status === 'approved' && (await paymentMatchesOrder(payment, orderId))) {
          await supabaseAdmin
            .from('orders')
            .update({ status: 'approved', mp_payment_id: String(payment.id), mp_status_detail: payment.status_detail ?? null })
            .eq('id', orderId);
          await finalizeApprovedOrder(orderId);
          return { order: { ...data, status: 'approved' } };
        }
      } catch (err) {
        console.error('No se pudo conciliar el pago al volver de Checkout Pro', orderId, err);
      }
    }

    return { order: data };
  } catch {
    return null;
  }
}

export default async function CheckoutSuccessPage({ searchParams }: { searchParams: Promise<{ order_id?: string; payment_id?: string }> }) {
  const { order_id, payment_id } = await searchParams;
  const data = await getOrder(order_id, payment_id);

  return (
    <>
      <TransactionalHeader step="confirmation" />
      <ClearCartOnMount />
      <CheckoutResult status="success" title="¡Gracias por tu compra!" actionHref="/catalogo" actionLabel="Seguir explorando">
        <p>{data?.order ? `Pedido confirmado para ${data.order.customer_name}.` : 'Tu pago se procesó correctamente.'}</p>
        <p>Te enviamos un email de confirmación con el detalle de tu compra.</p>
        {data?.order && (
          <div className="marli-result-order">
            <span>Pedido #{data.order.id.slice(0, 8).toUpperCase()}</span>
            <strong>{formatPrice(data.order.total_amount)}</strong>
          </div>
        )}
      </CheckoutResult>
      <TransactionalFooter />
    </>
  );
}
