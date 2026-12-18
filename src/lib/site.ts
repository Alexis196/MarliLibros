// Datos del sitio usados por SEO (metadata, sitemap, JSON-LD) y GEO (llms.txt).
export const SITE_NAME = 'Marli Libros';
export const SITE_TAGLINE = 'Libros, juegos didácticos, tarot, rompecabezas y agendas';
export const SITE_DESCRIPTION =
  'Marli Libros es una librería online argentina: libros de ficción, fantasía, romance, clásicos, infantil y juvenil, autoayuda, tarot y oráculos, rompecabezas, juegos didácticos y agendas. Pagás con Mercado Pago y recibís en todo el país o retirás en persona.';
export const SITE_LOCALE = 'es_AR';
export const SOCIAL_PROFILES = ['https://www.instagram.com/marlilibros/'];
export const WHATSAPP_URL = 'https://wa.me/5493705217630';

export function siteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL;
  return (raw && !raw.includes('localhost') ? raw : raw || 'http://localhost:3000').replace(/\/+$/, '');
}

export function absoluteUrl(path = '/'): string {
  return `${siteUrl()}${path.startsWith('/') ? path : `/${path}`}`;
}

// JSON.stringify no escapa "<": se reemplaza para que un texto con "</script>" no rompa el JSON-LD.
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function truncate(text: string | null | undefined, max = 155): string {
  const clean = (text ?? '').replace(/\s+/g, ' ').trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`;
}
