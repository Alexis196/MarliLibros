# Revisión de seguridad — Marli Libros

Fecha: 2026-12-17 · Alcance: código en `src/`, `supabase/*.sql`, `scripts/`, configuración y dependencias (`npm audit --omit=dev`).
Método: lectura estática del código. **No se probó contra la base real ni contra Mercado Pago**; los puntos marcados "verificar" dependen de cómo esté configurado el proyecto en Supabase.

## Resumen

| # | Severidad | Hallazgo |
|---|-----------|----------|
| 1 | Crítica | Next.js 16.2.9 con vulnerabilidades conocidas (bypass de proxy, RCE, DoS) |
| 2 | Alta | Buckets de Storage públicos, incluido el de comprobantes de gastos |
| 3 | Alta | Política `anon_select_books` con `using (true)`: expone borradores y `cost_price` (verificar) |
| 4 | Alta | `/api/orders/[id]` sin autenticación expone datos personales del cliente |
| 5 | Alta | Cupones: el límite de usos se aplica tarde y con carrera (se puede exceder) |
| 6 | Media | `PATCH /api/admin/expenses/[id]` pasa el body entero a la base (mass assignment) |
| 7 | Media | Sin rate limiting en endpoints públicos (checkout, reseñas, cupones) |
| 8 | Media | Reseñas: sin validación de longitud ni verificación de que el libro exista |
| 9 | Media | Webhook de Mercado Pago sin verificación de firma |
| 10 | Media | Pedidos `pending` sin expiración: reservan nada, pero llenan la base (spam) |
| 11 | Media | Redirect abierto parcial en `/auth/callback` (`next`) |
| 12 | Media | HTML del email con datos del cliente sin escapar |
| 13 | Baja | Mensajes de error internos devueltos al cliente en `process-payment` |
| 14 | Baja | Dependencias con avisos: `sharp`, `postcss`, `nanoid`, otras |
| 15 | Baja | Faltan cabeceras de seguridad (CSP, HSTS, etc.) |
| 16 | Baja | Filtros `or()`/`ilike` con entrada del usuario sin escapar `%`/`_`/`.` |
| 17 | Info | Archivo de secretos local con nombre equivocado (corregido) y buenas prácticas ya aplicadas |

---

## 1. Next.js 16.2.9 desactualizado — CRÍTICA

`npm audit --omit=dev` marca `next` como **crítico** para el rango `9.3.4-canary.0 – 16.4.4`. Entre los avisos:

- Bypass de Middleware/Proxy en App Router con Turbopack (GHSA-6gpp-xcg3-4w24). **Afecta directamente a este proyecto**: el control de `/admin` y `/api/admin` se apoya en `src/proxy.ts`.
- Ejecución remota de código sin autenticar en el API de optimización de imágenes (AVIF) y en `next/og`.
- Divulgación de endpoints internos de Server Functions, SSRF, envenenamiento de caché, DoS.

**Mitigación parcial ya presente:** cada Route Handler de admin vuelve a llamar a `requireAdmin()` (`src/lib/admin-auth.ts`), así que un bypass del proxy no abre la API de admin. Las páginas bajo `/admin` también se verifican en `src/app/admin/layout.tsx`.

**Acción:** actualizar a una versión corregida (el aviso sugiere `next@16.5.3` o superior) y volver a correr `npm audit`. Probar el build y el login/admin después.

## 2. Buckets de Storage públicos — ALTA

`src/lib/storage.ts` crea los tres buckets con `public: true`:

- `book-covers` y `author-photos`: está bien que sean públicos (son imágenes del catálogo).
- **`receipts`** (comprobantes y facturas de gastos, imágenes y PDF): cualquiera con la URL puede verlo. Los nombres son UUID aleatorios, así que no son adivinables, pero la URL queda en la respuesta de la API, en el historial del navegador del admin y en la tabla `expenses.receipt_url`. Si alguna se filtra, el archivo queda accesible para siempre. Estos documentos pueden contener CUIT, montos, datos de proveedores.

**Acción:** hacer `receipts` privado (`public: false`) y servirlo con URLs firmadas de corta duración (`createSignedUrl`) desde una ruta de admin. Migrar los comprobantes ya subidos.

Además, `/api/admin/upload-receipt` valida el tipo con `file.type`, que **lo declara el cliente**. Un admin podría subir contenido que no coincide con el tipo. Como el bucket es público, un PDF/HTML con contenido activo serviría desde el dominio de Supabase. Conviene validar los magic bytes (firma del archivo) y no confiar en `file.type`.

## 3. Política de lectura de `books` demasiado amplia — ALTA (verificar)

`supabase/seed.sql`: `create policy "anon_select_books" on public.books for select to anon using (true);`

El cliente del navegador usa la clave anónima (`NEXT_PUBLIC_SUPABASE_ANON_KEY`, pública por diseño). Con `using (true)`, **cualquiera puede consultar la tabla `books` directamente contra la API REST de Supabase** y leer:

- Libros en estado `draft` (el filtro `.eq('status','published')` solo está en el código del cliente, no en la base).
- **`cost_price`** (precio de costo) y demás columnas de gestión interna, porque RLS filtra filas, no columnas.

El mismo problema aplica a `authors` (`anon_select_authors`) si tuviera campos internos.

**Acción:** cambiar la política a `using (status = 'published')` y mover `cost_price` a una tabla o vista solo para admin (o revocar `select` de esa columna al rol `anon` con `revoke select (cost_price) on public.books from anon;` más `grant` de las columnas públicas). Verificar en el dashboard de Supabase cuáles políticas están realmente activas, porque el SQL del repo puede diferir de la base real.

## 4. `GET /api/orders/[id]` sin autenticación — ALTA

`src/app/api/orders/[id]/route.ts` usa la service role y devuelve, para cualquier ID: nombre del cliente, **dirección de envío**, total y los ítems comprados. No hay ninguna comprobación de que quien consulta sea el dueño del pedido.

Mitigante: el ID es un UUID v4 (no enumerable). Pero el ID viaja en la URL (`/checkout/success?order_id=…`), queda en historiales, logs, cabecera `Referer` y capturas compartidas. Cualquiera que obtenga el link ve nombre y dirección.

**Acción:** quitar `shipping_address` y el nombre completo de la respuesta pública (la página de éxito solo necesita estado y total), o exigir un token secreto adicional por pedido (por ejemplo un `public_token` aleatorio guardado en la orden y pasado en la URL). Agregar `Referrer-Policy: same-origin` o `no-referrer`.

## 5. Cupones: carrera y conteo tardío — ALTA

- `validateCoupon` comprueba `used_count >= max_uses`, pero el uso **solo se cuenta cuando el pago se aprueba** (`registerCouponUsage` en `finalizeApprovedOrder`). Mientras tanto, cualquier cantidad de pedidos pendientes puede usar el mismo cupón "de un solo uso".
- `registerCouponUsage` hace leer → sumar → escribir (`used_count + 1`) sin atomicidad. Dos aprobaciones simultáneas pierden un conteo.
- `POST /api/coupons/validate` permite **probar códigos sin límite** (fuerza bruta de códigos de descuento) y acepta un `subtotal` enviado por el cliente (solo informativo, el cálculo real se rehace en `resolveOrder`, eso está bien).

**Acción:** descontar el uso con una función SQL atómica (`update coupons set used_count = used_count + 1 where code = $1 and (max_uses is null or used_count < max_uses) returning ...`), idealmente al crear el pedido y devolviéndolo si el pago falla. Agregar rate limiting al endpoint de validación.

## 6. Mass assignment en gastos — MEDIA

`src/app/api/admin/expenses/[id]/route.ts` hace `updateExpense(id, body)` con el JSON completo, sin lista blanca de campos (a diferencia de productos, que usa `sanitizeProductInput`). Un admin (o un atacante con una sesión admin robada) puede escribir columnas no previstas como `id` o `created_at`, y una clave inexistente provoca un 500. Tampoco se validan tipos ni rangos en `POST` (`description`, `expense_date`, `currency`, `tags`).

**Acción:** validar y filtrar campos igual que en `product-input.ts`.

## 7. Sin rate limiting — MEDIA

Endpoints públicos sin límite de frecuencia ni CAPTCHA:

- `POST /api/checkout/cash`, `create-preference`, `process-payment`: crean filas en `orders`/`order_items` con la service role en cada llamada.
- `POST /api/reviews`: cualquiera puede inundar de reseñas falsas (sin verificación de compra).
- `POST /api/coupons/validate`: ver punto 5.

**Acción:** rate limiting por IP (por ejemplo con Upstash/Redis o la protección de la plataforma de hosting) y un CAPTCHA (Turnstile/hCaptcha) en reseñas y pedido en efectivo.

## 8. Reseñas — MEDIA

`src/lib/reviews.ts` valida el rating pero **no** la longitud de `reviewer_name` ni `comment`, ni que `bookId` sea un UUID existente. Se puede guardar texto arbitrariamente largo (abuso de almacenamiento). React escapa el contenido al renderizar, así que no se encontró XSS; **no hay ningún `dangerouslySetInnerHTML`** en el proyecto.

**Acción:** límites de longitud (por ejemplo 60 / 1000), validar UUID y moderar antes de publicar.

## 9. Webhook de Mercado Pago sin firma — MEDIA

`src/app/api/webhooks/mercadopago/route.ts` no verifica la cabecera `x-signature`. El diseño es razonable porque **vuelve a pedir el pago a la API de Mercado Pago** en vez de confiar en el payload, lo que impide falsificar un pago aprobado. Riesgos residuales:

- Cualquiera puede disparar consultas a la API de MP (gasto de cuota) y escrituras en la base enviando IDs válidos.
- No se comprueba que el monto cobrado (`payment.transaction_amount`) coincida con `orders.total_amount`, ni la moneda. Un pago aprobado por un monto menor asociado a un `external_reference` ajeno marcaría el pedido como aprobado. Hoy el `external_reference` lo fija el servidor, pero conviene validarlo igualmente (defensa en profundidad).
- La misma conciliación se hace en `src/app/checkout/success/page.tsx` mediante el parámetro `payment_id` de la URL; allí sí se contrasta `external_reference`, pero tampoco el monto.

**Acción:** validar la firma `x-signature` con el secreto del webhook y comparar `transaction_amount` con `total_amount`.

## 10. Pedidos pendientes sin expiración — MEDIA

Cada intento de checkout inserta un pedido `pending` que nunca se limpia. Sumado a la falta de rate limiting, permite llenar la tabla `orders` y ensuciar el panel de admin. El stock no se reserva al crear el pedido (solo se descuenta al aprobar), por lo que se puede vender de más; el sistema ya lo detecta con `stock_warning`, pero no lo impide.

**Acción:** tarea periódica que cancele pedidos `pending` viejos; considerar reservar stock con vencimiento.

## 11. Redirect en `/auth/callback` — MEDIA

`src/app/auth/callback/route.ts` redirige a `${origin}${next}` con `next` tomado de la query sin validar. Como se antepone `origin`, no se puede ir a otro dominio con una URL absoluta, pero un `next` que empiece con `@` o `.` (por ejemplo `@evil.com`) puede producir `https://sitio@evil.com`, que algunos navegadores interpretan como credenciales + host.

**Acción:** aceptar solo rutas que empiecen con `/` y no con `//`, y de preferencia una lista blanca (`/admin`).

## 12. HTML del email sin escapar — MEDIA

`src/lib/resend.ts` interpola `order.customer_name`, `item.title`, `item.author_name`, `shipping_address`, `address_reference`, etc. directamente en el HTML. El nombre y la dirección los escribe el cliente, así que un comprador puede inyectar HTML/enlaces en el correo que **la tienda envía a su propia dirección** (phishing con el remitente de la tienda hacia un tercero: el cliente indica el email destinatario en el checkout, por lo que también puede apuntar a otra persona).

**Acción:** escapar HTML en todas las variables interpoladas. Considerar verificar el correo del comprador o limitar los envíos por IP.

## 13. Errores internos expuestos — BAJA

`process-payment` devuelve `No pudimos crear el pedido: ${orderError?.message}` y el mensaje de `itemsError`, revelando detalles de la base al cliente. Devolver un mensaje genérico y dejar el detalle en el log.

## 14. Dependencias — BAJA/MEDIA

`npm audit --omit=dev` (resumen): `next` (crítico, ver punto 1), `sharp` (alta; vulnerabilidades de libvips/libheif, relevante porque se procesan imágenes subidas), `postcss`, `nanoid`, `source-map-js` (altas, de uso en build), `semver`, `baseline-browser-mapping` (moderadas). Las de `sharp` importan porque `image-server.ts` decodifica archivos subidos (solo por admin, lo que reduce el riesgo). `heic-convert` decodifica HEIC en JS puro sobre entradas no confiables.

**Acción:** `npm audit fix` para las que no rompen compatibilidad; revisar a mano `next` y `sharp`. Se instaló con avisos de scripts (`npm install-scripts`); revisarlos antes de aprobarlos.

## 15. Cabeceras de seguridad — BAJA

`next.config.ts` está vacío. No hay `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy` ni `frame-ancestors`/`X-Frame-Options` (clickjacking en `/admin`).

**Acción:** agregar `headers()` en `next.config.ts`. Hay que permitir los dominios de Mercado Pago y Supabase en la CSP.

## 16. Filtros PostgREST con entrada de usuario — BAJA

Los `.or(...)` con `search` (pedidos, productos, gastos) interpolan el texto del admin. En pedidos y productos se eliminan `,` y `()`, pero **no en `listExpenses`** (`src/lib/expenses.ts`), donde una coma o paréntesis en la búsqueda altera la sintaxis del filtro. Además, `%`, `_` y `.` no se escapan. Es solo para admin y no permite acceder a otras tablas, pero puede romper la búsqueda o dar resultados inesperados. Además `limit`/`offset` aceptan `NaN` o valores negativos sin validar.

## 17. Notas positivas y secretos

Cosas que **están bien**:

- Los precios, el descuento, el envío y el total se recalculan en el servidor (`resolveOrder`); el cliente no puede manipular importes. Cantidades validadas como enteros 1–99.
- Autorización de admin con `getUser()` (valida el token con Supabase, no solo decodifica la cookie) y verificada también dentro de cada handler.
- El rol de admin vive en `app_metadata` (no modificable por el usuario).
- La clave `service_role` solo se importa en código de servidor. `.env*` está en `.gitignore`.
- Descuento de stock atómico en SQL (`decrement_book_stock`).
- RLS activado en `orders`, `order_items`, `coupons`, `expenses`, `subscribers`, `reviews`, sin políticas para `anon` en tablas sensibles (acceso solo por service role).
- Sin `dangerouslySetInnerHTML`, `eval` ni `innerHTML` en el código.
- Las subidas de imágenes de portada/autor se reconvierten a WebP (elimina contenido activo).
- El webhook no confía en el payload y reconsulta el pago.

**Secretos:**

- El archivo `env` / `env.local` estaba sin punto inicial y sin trackear; ya se renombró a `.env.local` (ignorado por git). No se encontraron secretos en el historial de git del repositorio.
- Las credenciales de `.env.local` (service role de Supabase, token de Mercado Pago, API key de Resend) **pasaron por esta conversación solo como nombres de variables, sin valores**. Aun así, si alguna vez se compartió ese archivo, conviene rotarlas.
- Los scripts `create-admin.js` / `promote-admin.js` leen `.env` (`--env-file=.env`), pero el proyecto usa `.env.local`; ajustar el nombre del archivo o el script. `create-admin` recibe la contraseña por argumento de línea de comandos, lo que la deja en el historial de la terminal.
- `package.json` usa `--env-file=.env` y la guía dice `.env`: unificar.
- Mercado Pago está configurado con credenciales de **prueba**; recordar cambiar a producción y, al hacerlo, rotar y no reutilizar las de prueba.

## Orden sugerido de corrección

1. Actualizar Next.js y dependencias (punto 1 y 14).
2. Cerrar la lectura anónima de `books` (punto 3) y hacer privado `receipts` (punto 2).
3. Proteger `/api/orders/[id]` (punto 4) y arreglar cupones (punto 5).
4. Rate limiting + CAPTCHA (punto 7), validar firma y monto del webhook (punto 9).
5. Resto de endurecimientos (6, 8, 10–13, 15, 16).

---

## Estado de las correcciones (2026-12-18)

| # | Estado | Qué se hizo |
|---|--------|-------------|
| 1, 14 | Corregido | `next` 16.5.3, `sharp` 0.35.6 y `npm audit fix`: `npm audit --omit=dev` da 0 vulnerabilidades. El build compila. |
| 2 | Corregido (código) | Bucket `receipts` privado, URLs firmadas vía `/api/admin/receipts/view`, validación por bytes reales del archivo. **Falta correr el SQL** (también lo hace la app al subir un comprobante). |
| 3 | Corregido (SQL) | `supabase/security_hardening.sql`: política solo `published` y `cost_price` oculto para `anon`. **Falta correrlo en Supabase.** El catálogo ya no usa `select('*')`. |
| 4 | Corregido | Se eliminó `/api/orders/[id]` (nada del sitio lo usaba). |
| 5 | Parcial | Incremento atómico con `redeem_coupon` (SQL) y rate limit en validación. Sigue contándose al aprobar el pago, no al crear el pedido. |
| 6, 16 | Corregido | Lista blanca de campos en PATCH de gastos; búsqueda y paginación saneadas. |
| 7 | Parcial | Rate limit en memoria en checkout, reseñas y cupones (por instancia; no reemplaza un límite a nivel plataforma ni un CAPTCHA). |
| 8 | Corregido | Longitudes máximas y UUID en reseñas. |
| 9 | Corregido | Se compara monto y moneda con el pedido; firma `x-signature` activa si se define `MERCADOPAGO_WEBHOOK_SECRET`. |
| 10 | Pendiente | Limpieza de pedidos `pending` viejos. |
| 11 | Corregido | `next` de `/auth/callback` solo acepta rutas internas. |
| 12 | Corregido | Escape de HTML en el email. |
| 13 | Corregido | Mensajes genéricos en `process-payment`. |
| 15 | Parcial | Cabeceras (HSTS, nosniff, X-Frame-Options, Referrer-Policy, Permissions-Policy). Falta CSP. |
| 17 | Corregido | Scripts `create-admin`/`promote-admin` leen `.env.local`. |

Pasos manuales pendientes: correr `supabase/security_hardening.sql`, agregar `MERCADOPAGO_WEBHOOK_SECRET` en `.env.local` y en el hosting, y reiniciar `npm run dev`.
