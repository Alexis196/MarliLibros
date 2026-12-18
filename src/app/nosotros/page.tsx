import type { Metadata } from 'next';
import { InfoPage } from '@/components/InfoPage';

export const metadata: Metadata = {
  title: "Nosotros",
  description: "Conocé Marli Libros, una librería online argentina con libros, juegos didácticos, tarot y más.",
  alternates: { canonical: '/nosotros' },
};

export default function NosotrosPage() {
  return (
    <InfoPage title="Nosotros">
      <p>
        Marlilibros nació como el reflejo de un viaje personal: a lo largo de los años descubrimos
        en la lectura una forma de transformar la vida, y hoy nuestro mayor deseo es compartir ese
        legado con cada persona que visita la tienda.
      </p>
      <p>
        Entendemos la selección de cada libro como un acto de cuidado: elegimos títulos que invitan
        a mirar hacia adentro y que actúan como faros en momentos de búsqueda. Marlilibros es
        nuestra manera de sembrar luz y construir una comunidad donde cada lectura sea una
        oportunidad de crecimiento.
      </p>
      <p>
        Te invitamos a recorrer este espacio como lo que es: un lugar donde las palabras se
        convierten en herramientas para sanar y evolucionar.
      </p>
    </InfoPage>
  );
}
