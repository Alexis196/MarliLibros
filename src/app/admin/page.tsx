import Link from 'next/link';
import { getDashboardStats, type DashboardInsight } from '@/lib/admin-stats';
import { SalesChart } from '@/components/admin/SalesChart';
import { TopSellersPanel } from '@/components/admin/TopSellersPanel';

function formatPrice(price: number) {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(price);
}

function formatRelative(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'ahora';
  if (mins < 60) return `hace ${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `hace ${hours}h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'ayer';
  if (days < 7) return `hace ${days}d`;
  return new Date(dateStr).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' });
}

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0].toUpperCase())
    .join('');
}

const STATUS_LABEL: Record<string, string> = {
  approved: 'Aprobado',
  pending: 'Pendiente',
  in_process: 'En proceso',
  rejected: 'Rechazado',
  cancelled: 'Cancelado',
};

const STATUS_COLOR: Record<string, string> = {
  approved: '#345457',
  pending: '#C8A86B',
  in_process: '#C8A86B',
  rejected: '#B85C5C',
  cancelled: '#9AA6A4',
};

function TrendBadge({ delta }: { delta: number | null }) {
  if (delta === null) return null;
  const up = delta >= 0;
  return (
    <span
      className="text-[11px] font-bold px-1.5 py-0.5 rounded-full"
      style={{
        backgroundColor: up ? 'rgba(52,84,87,0.10)' : 'rgba(184,92,92,0.10)',
        color: up ? '#345457' : '#B85C5C',
      }}
    >
      {up ? '↑' : '↓'} {Math.abs(delta)}%
    </span>
  );
}

function MetricIcon({ kind }: { kind: string }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {kind === 'dispatch' && <><path d="M3 7h11v10H3zM14 10h4l3 3v4h-7" /><circle cx="7" cy="18" r="2" /><circle cx="18" cy="18" r="2" /></>}
      {kind === 'orders' && <><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4V2h6v2M9 10h6M9 14h6" /></>}
      {kind === 'revenue' && <><path d="M4 19V5M4 19h16M8 15l4-4 3 2 5-6M16 7h4v4" /></>}
      {kind === 'ticket' && <><path d="M4 6h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4zM13 7v2m0 3v1m0 3v1" /></>}
      {kind === 'total' && <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18M7 15h3" /></>}
    </svg>
  );
}

function InsightsSection({ insights, hasPendingOrders }: { insights: DashboardInsight[]; hasPendingOrders: boolean }) {
  if (insights.length === 0) return null;

  return (
    <section className="admin-insights" aria-label="Avisos del negocio">
      {insights.map(insight => (
        <div key={insight.text} className="admin-insight" data-severity={insight.severity}>
          <span className="admin-insight-icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="9" />
              {insight.severity === 'success' ? <path d="m8 12 3 3 5-6" /> : <path d="M12 8v5m0 3h.01" />}
            </svg>
          </span>
          <span>{insight.text}</span>
        </div>
      ))}
      {hasPendingOrders && <Link href="/admin/pedidos" className="admin-insight-action">Gestionar pedidos <span aria-hidden="true">→</span></Link>}
    </section>
  );
}
export default async function AdminDashboardPage() {
  const stats = await getDashboardStats();

  const cards = [
    {
      label: 'Por despachar', kind: 'dispatch',
      value: String(stats.pendingDispatch),
      delta: null,
      accent: stats.pendingDispatch > 0,
      urgent: stats.pendingDispatch >= 5,
      href: '/admin/pedidos?dispatch=1',
      sub: stats.pendingDispatch > 0 ? 'Requieren envío' : 'Al día ✓',
    },
    {
      label: 'Pedidos de hoy', kind: 'orders',
      value: String(stats.ordersToday),
      delta: null,
      accent: false,
      urgent: false,
      href: null,
      sub: `${stats.ordersThisMonth} este mes`,
    },
    {
      label: 'Facturación del mes', kind: 'revenue',
      value: formatPrice(stats.revenueThisMonth),
      delta: stats.revenueDelta,
      accent: false,
      urgent: false,
      href: null,
      sub: 'vs. mes anterior',
    },
    {
      label: 'Ticket promedio', kind: 'ticket',
      value: formatPrice(stats.averageTicketThisMonth),
      delta: stats.ticketDelta,
      accent: false,
      urgent: false,
      href: null,
      sub: `${stats.ordersThisMonth} pedidos aprobados`,
    },
    {
      label: 'Facturación total', kind: 'total',
      value: formatPrice(stats.totalRevenue),
      delta: null,
      accent: false,
      urgent: false,
      href: null,
      sub: `${stats.totalOrders} pedidos históricos`,
    },
  ];

  const dateLabel = new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'long',
    timeZone: 'America/Argentina/Buenos_Aires',
  }).format(new Date());

  return (
    <div className="admin-dashboard">
      <header className="admin-dashboard-header">
        <div>
          <p className="admin-dashboard-date">{dateLabel}</p>
          <h1>Dashboard</h1>
          <p className="admin-dashboard-description">Resumen de ventas y actividad de tu librería.</p>
        </div>
        <Link href="/admin/pedidos" className="admin-primary-action">Ver pedidos <span aria-hidden="true">→</span></Link>
      </header>

      <div className="admin-metrics">
        {cards.map(card => {
          const inner = (
            <div className="admin-metric" data-kind={card.kind} data-urgent={card.urgent || undefined} data-accent={card.accent || undefined}>
              <div className="admin-metric-top">
                <span className="admin-metric-label">{card.label}</span>
                <span className="admin-metric-icon"><MetricIcon kind={card.kind} /></span>
              </div>
              <p className="admin-metric-value">{card.value}</p>
              <div className="admin-metric-bottom">
                {card.delta !== null && <TrendBadge delta={card.delta} />}
                <p>{card.sub}</p>
                {card.href && <span className="ml-auto" aria-hidden="true">↗</span>}
              </div>
            </div>
          );

          return card.href ? (
            <Link key={card.label} href={card.href} className="block min-w-0">{inner}</Link>
          ) : (
            <div key={card.label} className="min-w-0">{inner}</div>
          );
        })}
      </div>

      <InsightsSection insights={stats.insights} hasPendingOrders={stats.pendingDispatch > 0 || stats.pendingApproval > 0} />

      <div className="admin-analytics-grid">
        <SalesChart />
        <TopSellersPanel />
      </div>

      <section className="admin-panel admin-recent-orders">
        <div className="admin-panel-header">
          <div>
            <h2>Pedidos recientes</h2>

          </div>
          <Link href="/admin/pedidos" className="admin-panel-link">Ver todos →</Link>
        </div>
        {stats.recentOrders.length === 0 ? (
          <div className="py-12 flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-full flex items-center justify-center" style={{ backgroundColor: 'rgba(52,84,87,0.06)' }}>
              <span className="text-xl">📦</span>
            </div>
            <p className="text-sm font-semibold text-gray-600">Sin pedidos aún</p>
            <p className="text-xs text-gray-400">Cuando lleguen los primeros pedidos aparecerán aquí</p>
          </div>
        ) : (
          <div className="overflow-x-auto -mx-1">
            <table className="admin-orders-table w-full text-sm min-w-[480px]">
              <thead>
                <tr className="text-left text-[11px] text-gray-400 uppercase tracking-wide">
                  <th className="pb-3 font-semibold px-1">Cliente</th>
                  <th className="pb-3 font-semibold px-1">Estado</th>
                  <th className="pb-3 font-semibold px-1">Despacho</th>
                  <th className="pb-3 font-semibold px-1 text-right">Total</th>
                  <th className="pb-3 font-semibold px-1 text-right">Cuándo</th>
                </tr>
              </thead>
              <tbody>
                {stats.recentOrders.map(order => (
                  <tr
                    key={order.id}
                    className="border-t border-gray-100 group transition-colors duration-150 hover:bg-[rgba(52,84,87,0.02)]"
                  >
                    <td className="py-3 px-1">
                      <div className="flex items-center gap-2.5">
                        <div
                          className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-[11px] font-bold text-white"
                          style={{ backgroundColor: '#345457' }}
                        >
                          {initials(order.customer_name)}
                        </div>
                        <span className="text-gray-700 font-medium">{order.customer_name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-1">
                      <span
                        className="text-[12px] font-semibold px-2 py-0.5 rounded-full"
                        style={{
                          backgroundColor: `${STATUS_COLOR[order.status] ?? '#9AA6A4'}1A`,
                          color: STATUS_COLOR[order.status] ?? '#9AA6A4',
                        }}
                      >
                        {STATUS_LABEL[order.status] ?? order.status}
                      </span>
                    </td>
                    <td className="py-3 px-1">
                      {order.status === 'approved' ? (
                        order.shipped ? (
                          <span className="text-[12px] font-semibold" style={{ color: '#345457' }}>
                            <span className="mr-1">✓</span>Despachado
                          </span>
                        ) : (
                          <span className="text-[12px] font-semibold" style={{ color: '#C8A86B' }}>
                            <span className="mr-1">📦</span>Pendiente
                          </span>
                        )
                      ) : (
                        <span className="text-gray-400 text-[12px]">—</span>
                      )}
                    </td>
                    <td className="py-3 px-1 text-right font-bold" style={{ color: '#345457' }}>
                      {formatPrice(order.total_amount)}
                    </td>
                    <td className="py-3 px-1 text-right text-[12px] text-gray-400 whitespace-nowrap">
                      {formatRelative(order.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
