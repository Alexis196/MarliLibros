import type { Metadata } from "next";
import { Geist, Playfair_Display } from "next/font/google";
import "./globals.css";
import { CartProvider } from "@/contexts/CartContext";
import { FavoritesProvider } from "@/contexts/FavoritesContext";
import { StoreProvider } from "@/contexts/StoreContext";
import { AuthorsProvider } from "@/contexts/AuthorsContext";
import { BooksProvider } from "@/contexts/BooksContext";
import { CartDrawer } from "@/components/CartDrawer";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const playfair = Playfair_Display({ variable: "--font-playfair", subsets: ["latin"], style: ["normal", "italic"] });

export const metadata: Metadata = {
  title: "Marli Libros — Encontrá tu próxima historia",
  description: "Libros, juegos didácticos, agendas, tarot, rompecabezas y mucho más.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${geist.variable} ${playfair.variable} antialiased`}>
      <body className="min-h-screen flex flex-col">
        <StoreProvider>
          <AuthorsProvider>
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
