import type { Metadata, Viewport } from "next";
import { Geist, Playfair_Display } from "next/font/google";
import "./globals.css";
import { CartProvider } from "@/contexts/CartContext";
import { FavoritesProvider } from "@/contexts/FavoritesContext";
import { StoreProvider } from "@/contexts/StoreContext";
import { AuthorsProvider } from "@/contexts/AuthorsContext";
import { BooksProvider } from "@/contexts/BooksContext";
import { CartDrawer } from "@/components/CartDrawer";
import { getStoreSnapshot, getAllAuthors } from "@/lib/catalog-server";
import { SITE_NAME, SITE_TAGLINE, SITE_DESCRIPTION, SITE_LOCALE, SOCIAL_PROFILES, WHATSAPP_URL, siteUrl, absoluteUrl, jsonLd } from "@/lib/site";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const playfair = Playfair_Display({ variable: "--font-playfair", subsets: ["latin"], style: ["normal", "italic"] });

export const viewport: Viewport = {
  themeColor: "#345457",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: `${SITE_NAME} — ${SITE_TAGLINE}`,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: SITE_LOCALE,
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
    url: "/",
    images: [{ url: "/logoIco.png", alt: SITE_NAME }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
    images: ["/logoIco.png"],
  },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  verification: { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION },
};

// Datos estructurados del sitio completo: quién es la tienda y cómo se busca en ella.
// Ayudan a buscadores y a asistentes de IA a identificar la marca y citarla correctamente.
const siteJsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "BookStore",
    "@id": absoluteUrl("/#organization"),
    name: SITE_NAME,
    description: SITE_DESCRIPTION,
    url: absoluteUrl("/"),
    logo: absoluteUrl("/logoIco.png"),
    image: absoluteUrl("/logoIco.png"),
    sameAs: SOCIAL_PROFILES,
    areaServed: { "@type": "Country", name: "Argentina" },
    currenciesAccepted: "ARS",
    paymentAccepted: "Tarjeta de crédito, tarjeta de débito, transferencia, Mercado Pago, efectivo",
    contactPoint: { "@type": "ContactPoint", contactType: "customer service", url: WHATSAPP_URL, availableLanguage: "es" },
  },
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": absoluteUrl("/#website"),
    name: SITE_NAME,
    url: absoluteUrl("/"),
    inLanguage: "es-AR",
    publisher: { "@id": absoluteUrl("/#organization") },
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${absoluteUrl("/catalogo")}?search={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  },
];

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Consultas cacheadas 5 min en el servidor (no por visitante): los contexts nacen con datos.
  const [storeSnapshot, authors] = await Promise.all([getStoreSnapshot(), getAllAuthors()]);

  return (
    <html lang="es-AR" className={`${geist.variable} ${playfair.variable} antialiased`}>
      <body className="min-h-screen flex flex-col">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(siteJsonLd) }} />
        <StoreProvider initialData={storeSnapshot}>
          <AuthorsProvider initialAuthors={authors}>
            <BooksProvider>
              <FavoritesProvider>
                <CartProvider>
                  {children}
                  <CartDrawer />
                </CartProvider>
              </FavoritesProvider>
            </BooksProvider>
          </AuthorsProvider>
        </StoreProvider>
      </body>
    </html>
  );
}
