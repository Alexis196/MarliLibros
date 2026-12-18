import { NextRequest, NextResponse } from 'next/server';
import { rateLimit } from '@/lib/rate-limit';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { mpPayment } from '@/lib/mercadopago';
import { finalizeApprovedOrder } from '@/lib/order-fulfillment';
import { resolveOrder, type CartItemInput } from '@/lib/checkout-helpers';
import { rejectionMessage } from '@/lib/mp-errors';

const STATUS_MAP: Record<string, string> = {
  approved: 'approved',
  rejected: 'rejected',
  in_process: 'in_process',
  pending: 'pending',
  cancelled: 'cancelled',
  refunded: 'cancelled',
};

type CardFormData = {
  token: string;
  issuer_id: string;
  payment_method_id: string;
  installments: number;
  payer: {
    email?: string;
    identification?: { type: string; number: string };
  };
};

export async function POST(req: NextRequest) {
  const limited = rateLimit(req, 'pay', 10, 10 * 60_000);
  if (limited) return limited;
  try {
    const { customer, items, couponCode, formData } = (await req.json()) as {
      customer: {
        name: string;
        email: string;
        phone?: string;
        address: string;
        city: string;
        province: string;
        postalCode: string;
        reference: string;
        deliveryMethod?: 'shipping' | 'pickup';
      };
      items: CartItemInput[];
      couponCode?: string;
      formData: CardFormData;
    };

    const isPickup = customer?.deliveryMethod === 'pickup';

    if (!customer?.name || !customer?.email || (!isPickup && (!customer?.address || !customer?.city || !customer?.province || !customer?.postalCode || !customer?.reference))) {
      return NextResponse.json({ error: 'Faltan datos del cliente.' }, { status: 400 });
    }
    if (!formData?.token) {
      return NextResponse.json({ error: 'Faltan datos de la tarjeta.' }, { status: 400 });
    }
    if (!process.env.MERCADOPAGO_ACCESS_TOKEN) {
      console.error('MERCADOPAGO_ACCESS_TOKEN no está configurado');
      return NextResponse.json({ error: 'El pago con tarjeta no está disponible en este momento.' }, { status: 503 });
    }

    const resolved = await resolveOrder(items, couponCode, isPickup ? 'pickup' : 'shipping');
    if (!resolved.ok) {
      return NextResponse.json({ error: resolved.error }, { status: 400 });
    }
    const { orderItems, discountAmount, couponCode: appliedCoupon, shippingCost, totalAmount } = resolved.order;

    const { data: order, error: orderError } = await supabaseAdmin
      .from('orders')
      .insert({
        customer_name: customer.name,
        customer_email: customer.email,
        customer_phone: customer.phone || null,
        shipping_address: isPickup ? 'Retiro en persona' : customer.address,
        city: isPickup ? null : customer.city,
        province: isPickup ? null : customer.province,
        postal_code: isPickup ? null : customer.postalCode,
        address_reference: isPickup ? null : customer.reference,
        delivery_method: isPickup ? 'pickup' : 'shipping',
        shipping_cost: shippingCost,
        total_amount: totalAmount,
        coupon_code: appliedCoupon,
        discount_amount: discountAmount,
        status: 'pending',
      })
      .select()
      .single();

    if (orderError || !order) {
      console.error('orders insert error', orderError);
      return NextResponse.json({ error: 'No pudimos crear el pedido.' }, { status: 500 });
    }

    const { error: itemsError } = await supabaseAdmin
      .from('order_items')
      .insert(orderItems.map(i => ({ ...i, order_id: order.id })));

    if (itemsError) {
      console.error('order_items insert error', itemsError);
      return NextResponse.json({ error: 'No pudimos guardar los items del pedido.' }, { status: 500 });
    }

    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
    const notificationUrl = siteUrl && !siteUrl.includes('localhost')
      ? `${siteUrl}/api/webhooks/mercadopago`
      : undefined;

    let payment;
    try {
      payment = await mpPayment.create({
        body: {
          transaction_amount: totalAmount,
          token: formData.token,
          description: 'Compra en Marli Libros',
          installments: formData.installments,
          payment_method_id: formData.payment_method_id,
          issuer_id: formData.issuer_id ? Number(formData.issuer_id) : undefined,
          payer: {
            email: formData.payer?.email || customer.email,
            identification: formData.payer?.identification,
          },
          external_reference: order.id,
          ...(notificationUrl && { notification_url: notificationUrl }),
        },
      });
    } catch (mpErr) {
      // La API de MP rechazó la request (token vencido, credenciales inválidas, monto
      // inválido, etc.). Marcamos el pedido para que no quede "pending" fantasma.
      console.error('mercadopago payment.create error', JSON.stringify(mpErr, Object.getOwnPropertyNames(mpErr as object)));
      await supabaseAdmin
        .from('orders')
        .update({ status: 'rejected', mp_status_detail: (mpErr as Error)?.message?.slice(0, 250) ?? 'mp_api_error' })
        .eq('id', order.id);
      return NextResponse.json(
        { error: 'No pudimos procesar el pago con Mercado Pago. Revisá los datos de la tarjeta e intentá de nuevo.' },
        { status: 502 }
      );
    }

    const status = STATUS_MAP[payment.status ?? ''] ?? 'pending';

    await supabaseAdmin
      .from('orders')
      .update({
        status,
        mp_payment_id: payment.id ? String(payment.id) : null,
        mp_status_detail: payment.status_detail ?? null,
      })
      .eq('id', order.id);

    if (status === 'approved') {
      await finalizeApprovedOrder(order.id);
    }

    return NextResponse.json({
      status,
      status_detail: payment.status_detail,
      order_id: order.id,
      // Mensaje listo para mostrar si fue rechazado (el cliente puede reintentar en el momento).
      ...(status === 'rejected' && { message: rejectionMessage(payment.status_detail) }),
    });
  } catch (err) {
    console.error('process-payment error', err);
    return NextResponse.json({ error: 'Ocurrió un error al procesar el pago. Intentá de nuevo.' }, { status: 500 });
  }
}
