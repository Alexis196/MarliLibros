import { createHmac, timingSafeEqual } from 'crypto';
import type { NextRequest } from 'next/server';
import { supabaseAdmin } from './supabase-admin';

// Verifica la firma x-signature de las notificaciones de Mercado Pago.
// Solo se exige si MERCADOPAGO_WEBHOOK_SECRET está configurado (Tus integraciones > Webhooks > clave secreta).
export function verifyWebhookSignature(req: NextRequest, dataId: string | undefined): boolean {
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  if (!secret) return true;

  const header = req.headers.get('x-signature');
  const requestId = req.headers.get('x-request-id') ?? '';
  if (!header || !dataId) return false;

  const parts = Object.fromEntries(header.split(',').map(p => p.trim().split('=') as [string, string]));
  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1) return false;

  const id = /^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId;
  const manifest = `id:${id};request-id:${requestId};ts:${ts};`;
  const expected = createHmac('sha256', secret).update(manifest).digest('hex');

  const a = Buffer.from(expected);
  const b = Buffer.from(v1);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Un pago solo cuenta como aprobado si el monto cobrado coincide con el total del pedido.
export async function paymentMatchesOrder(
  payment: { transaction_amount?: number; currency_id?: string },
  orderId: string
): Promise<boolean> {
  const { data: order } = await supabaseAdmin.from('orders').select('total_amount').eq('id', orderId).single();
  if (!order) return false;
  if (payment.currency_id && payment.currency_id !== 'ARS') return false;
  return Math.abs(Number(payment.transaction_amount) - Number(order.total_amount)) < 0.01;
}
