import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@/lib/site';

const PRIVATE = ['/admin', '/api/', '/checkout', '/carrito', '/favoritos', '/login', '/recuperar-contrasena', '/actualizar-contrasena', '/auth/'];

// Se permite explícitamente a los rastreadores de buscadores y de asistentes de IA
// (ChatGPT, Claude, Perplexity, Gemini, etc.) para que puedan leer y citar el catálogo.
const AI_CRAWLERS = [
  'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-User', 'Claude-SearchBot',
  'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'CCBot', 'Bytespider',
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: PRIVATE },
      ...AI_CRAWLERS.map(userAgent => ({ userAgent, allow: '/', disallow: PRIVATE })),
    ],
    sitemap: absoluteUrl('/sitemap.xml'),
    host: absoluteUrl('/'),
  };
}
