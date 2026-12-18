import { revalidateTag } from 'next/cache';

// Invalida el cache del catálogo público (ver catalog-server.ts) para que un cambio hecho
// en el panel de admin se vea en la tienda al instante, en vez de esperar los 5 minutos.
export function revalidateCatalog(...tags: ('books' | 'authors' | 'reviews')[]) {
  for (const tag of tags) revalidateTag(tag, { expire: 0 });
}
