import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Autores',
  description: 'Conocé a los autores de los libros de Marli Libros: biografías y todos sus títulos disponibles.',
  alternates: { canonical: '/autores' },
};;

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
