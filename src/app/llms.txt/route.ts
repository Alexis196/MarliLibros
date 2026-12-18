import { getAllAuthors, getSitemapBooks } from '@/lib/catalog-server';
import { CATEGORY_NAMES } from '@/lib/categories';
import { SITE_NAME, SITE_DESCRIPTION, WHATSAPP_URL, SOCIAL_PROFILES, absoluteUrl } from '@/lib/site';

export const revalidate = 3600;

// /llms.txt: resumen en texto plano del sitio pensado para asistentes de IA (GEO).
// Dice quién es la tienda, qué vende, cómo se compra y dónde está cada cosa.
export async function GET() {
  const [authors, books] = await Promise.all([getAllAuthors(), getSitemapBooks()]);

  const lines = [
    `# ${SITE_NAME}`,
    '',
    `> ${SITE_DESCRIPTION}`,
    '',
    '## Datos clave',
    '- País y moneda: Argentina, precios en pesos argentinos (ARS).',
    '- Idioma: español (es-AR).',
    '- Pagos: tarjeta de crédito y débito, transferencia y Mercado Pago; también pago en efectivo coordinado.',
    '- Entrega: envío a todo el país (tarifa fija informada en el checkout) o retiro en persona sin costo.',
    `- Catálogo: ${books.length} productos publicados y ${authors.length} autores.`,
    `- Contacto: WhatsApp ${WHATSAPP_URL}${SOCIAL_PROFILES[0] ? ` · Instagram ${SOCIAL_PROFILES[0]}` : ''}`,
    '',
    '## Secciones principales',
    `- [Catálogo completo](${absoluteUrl('/catalogo')}): todos los productos con filtros y búsqueda.`,
    `- [Novedades](${absoluteUrl('/catalogo?novedades=1')}): últimos ingresos.`,
    `- [Autores](${absoluteUrl('/autores')}): biografías y libros de cada autor.`,
    `- [Preguntas frecuentes](${absoluteUrl('/faq')})`,
    `- [Envíos](${absoluteUrl('/envios')})`,
    `- [Formas de pago](${absoluteUrl('/formas-de-pago')})`,
    `- [Nosotros](${absoluteUrl('/nosotros')})`,
    `- [Contacto](${absoluteUrl('/contacto')})`,
    '',
    '## Categorías',
    ...CATEGORY_NAMES.map(c => `- [${c}](${absoluteUrl(`/catalogo?categoria=${encodeURIComponent(c)}`)})`),
    '',
    '## Autores',
    ...authors.slice(0, 100).map(a => `- [${a.name}](${absoluteUrl(`/autor/${a.id}`)})${a.nationality ? ` (${a.nationality})` : ''}`),
    '',
    '## Más información',
    `- [Sitemap completo](${absoluteUrl('/sitemap.xml')}): cada libro tiene su página con precio, stock, descripción y reseñas.`,
    '',
  ];

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600, s-maxage=3600' },
  });
}
