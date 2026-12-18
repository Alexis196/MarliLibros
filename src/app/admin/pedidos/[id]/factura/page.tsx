import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getAdminUser } from '@/lib/supabase-server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { PrintLabelButton } from '@/components/admin/PrintLabelButton';

type SaleItem = {
  id: string;
  title: string;
  author_name: string | null;
  price: number;
  quantity: number;
};

const STATUS_LABELS: Record<string, string> = {
  approved: 'Pago confirmado',
  pending: 'Pago pendiente',
  in_process: 'Pago en proceso',
  rejected: 'Pago rechazado',
  cancelled: 'Pedido cancelado',
};

function formatAmount(cents: number) {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

function toCents(value: number | string | null | undefined) {
  return Math.round(Number(value ?? 0) * 100);
}

export default async function FacturaXPage({ params }: { params: Promise<{ id: string }> }) {
  if (!await getAdminUser()) redirect('/login');

  const { id } = await params;
  const { data: order, error } = await supabaseAdmin
    .from('orders')
    .select('id, created_at, status, customer_name, customer_email, customer_phone, shipping_address, city, province, postal_code, delivery_method, payment_method, shipping_cost, discount_amount, coupon_code, total_amount, order_items(id, title, author_name, price, quantity)')
    .eq('id', id)
    .single();

  if (error || !order) notFound();

  const items: SaleItem[] = order.order_items ?? [];
  const subtotal = items.reduce((sum, item) => sum + toCents(item.price) * item.quantity, 0);
  const shipping = toCents(order.shipping_cost);
  const discount = toCents(order.discount_amount);
  const total = toCents(order.total_amount);
  const difference = total - (subtotal + shipping - discount);
  const shortId = order.id.slice(0, 8).toUpperCase();
  const date = order.created_at ? new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'medium',
    timeZone: 'America/Argentina/Buenos_Aires',
  }).format(new Date(order.created_at)) : 'Sin fecha registrada';
  const cash = order.payment_method === 'cash' || order.delivery_method === 'cash';
  const pickup = order.delivery_method === 'pickup';
  const location = [order.city, order.province, order.postal_code && `CP ${order.postal_code}`].filter(Boolean).join(' · ');

  return (
    <div className="mx-auto max-w-[210mm] print:max-w-none">
      <style>{'@page { size: A4; margin: 12mm; }'}</style>
      <div className="print:hidden flex flex-wrap items-center justify-between gap-3 mb-5">
        <Link href="/admin/pedidos" className="admin-secondary-action">← Volver a pedidos</Link>
        <PrintLabelButton label="Imprimir / Guardar PDF" autoPrint={false} />
      </div>

      <article className="marli-invoice">
        <header className="marli-invoice-header">
          <div className="marli-invoice-brand">
            <p>MARLI</p>
            <span>Libros</span>
          </div>
          <div className="marli-invoice-type">
            <span className="marli-invoice-letter">X</span>
            <strong>DOCUMENTO NO VÁLIDO COMO FACTURA</strong>
          </div>
          <div className="marli-invoice-reference">
            <h1>Factura X</h1>
            <p>Pedido #{shortId}</p>
            <p>Fecha de venta: {date}</p>
          </div>
        </header>

        <div className="marli-invoice-details">
          <section>
            <h2>Datos del cliente</h2>
            <p className="font-semibold">{order.customer_name}</p>
            {order.customer_email && <p>{order.customer_email}</p>}
            {order.customer_phone && <p>Tel. {order.customer_phone}</p>}
            {order.shipping_address && !pickup && <p>{order.shipping_address}</p>}
            {location && !pickup && <p>{location}</p>}
          </section>
          <section>
            <h2>Datos de la operación</h2>
            <p><strong>Estado:</strong> {STATUS_LABELS[order.status] ?? order.status}</p>
            <p><strong>Medio de pago:</strong> {cash ? 'Efectivo o transferencia' : 'Mercado Pago'}</p>
            <p><strong>Entrega:</strong> {pickup ? 'Retiro en persona' : cash ? 'A coordinar' : 'Envío a domicilio'}</p>
          </section>
        </div>

        <section className="marli-invoice-products">
          <h2>Detalle de la compra</h2>
          {items.length > 0 ? (
            <div className="overflow-x-auto print:overflow-visible">
              <table className="marli-invoice-table">
                <thead>
                  <tr>
                    <th scope="col">Producto</th>
                    <th scope="col" className="text-center">Cant.</th>
                    <th scope="col" className="text-right">Precio unitario</th>
                    <th scope="col" className="text-right">Importe</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map(item => (
                    <tr key={item.id}>
                      <td><strong>{item.title}</strong>{item.author_name && <small>{item.author_name}</small>}</td>
                      <td className="text-center">{item.quantity}</td>
                      <td className="text-right whitespace-nowrap">{formatAmount(toCents(item.price))}</td>
                      <td className="text-right whitespace-nowrap">{formatAmount(toCents(item.price) * item.quantity)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-gray-600 py-4">El pedido no tiene productos registrados.</p>
          )}
        </section>

        <section className="marli-invoice-totals" aria-label="Importes de la venta">
          {items.length > 0 && <>
            <div><span>Subtotal</span><span>{formatAmount(subtotal)}</span></div>
            <div><span>Envío</span><span>{formatAmount(shipping)}</span></div>
            {discount > 0 && <div><span>Descuento{order.coupon_code && ` (${order.coupon_code})`}</span><span>−{formatAmount(discount)}</span></div>}
            {difference !== 0 && <div><span>Diferencia con el total registrado</span><span>{formatAmount(difference)}</span></div>}
          </>}
          <div className="marli-invoice-total"><strong>Total (ARS)</strong><strong>{formatAmount(total)}</strong></div>
        </section>

        <footer className="marli-invoice-footer">
          <p>Gracias por elegir Marli Libros.</p>
          <p>Referencia del pedido: {order.id}</p>
        </footer>
      </article>
    </div>
  );
}
