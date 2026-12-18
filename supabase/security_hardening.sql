-- ================================================
-- Marli Libros — Endurecimiento de seguridad
-- Ejecutar en: Supabase Dashboard → SQL Editor
-- Es idempotente: se puede correr más de una vez
-- ================================================

-- 1) books: el público (anon) solo puede leer libros publicados (antes veía también borradores).
drop policy if exists "anon_select_books" on public.books;
create policy "anon_select_books" on public.books
  for select to anon using (status = 'published');

-- 2) El precio de costo es información interna: el rol anon no puede leer esa columna.
--    (select * desde el cliente anónimo deja de funcionar: el sitio ya pide solo estas columnas.)
revoke select on public.books from anon;
grant select (id, title, author_name, category, price, promotional_price, status, description,
              cover_url, new_until, rating, pages, year, featured, stock, created_at)
  on public.books to anon;

-- (created_at hace falta: la tienda ordena por fecha y el sitemap la lee. Si ya corriste este
--  archivo antes de agregarla, alcanza con: grant select (created_at) on public.books to anon;)

-- 3) Cupones: incremento atómico que respeta max_uses (evita la carrera de leer-sumar-guardar).
create or replace function public.redeem_coupon(p_code text)
returns boolean
language plpgsql
security invoker
as $$
declare
  v_rows integer;
begin
  update public.coupons
     set used_count = used_count + 1
   where code = p_code
     and (max_uses is null or used_count < max_uses);
  get diagnostics v_rows = row_count;
  return v_rows > 0;
end;
$$;

-- Solo el servidor (service role) puede ejecutar estas funciones.
revoke execute on function public.redeem_coupon(text) from public, anon, authenticated;
revoke execute on function public.decrement_book_stock(uuid, integer) from public, anon, authenticated;

-- 4) El bucket "receipts" pasa a privado (la app también lo hace al subir un comprobante).
update storage.buckets set public = false where id = 'receipts';
