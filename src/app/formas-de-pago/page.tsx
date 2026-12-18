import type { Metadata } from 'next';
import { InfoPage } from '@/components/InfoPage';

export const metadata: Metadata = {
  title: "Formas de pago",
  description: "Pagá con tarjeta de crédito, débito o transferencia a través de Mercado Pago.",
  alternates: { canonical: '/formas-de-pago' },
};

export default function FormasDePagoPage() {
  return (
    <InfoPage title="Formas de pago">
      <p>Podés pagar tu compra con cualquiera de estos medios:</p>
      <ul className="list-disc pl-5 space-y-1">
        <li>Tarjetas de crédito (Visa, Mastercard y otras marcas habilitadas en Mercado Pago).</li>
        <li>Tarjetas de débito.</li>
        <li>Transferencia bancaria.</li>
        <li>Dinero en cuenta de Mercado Pago.</li>
        <li>Efectivo, al recibir tu pedido.</li>
      </ul>
      <p>
        Los pagos con tarjeta, transferencia o dinero en cuenta se procesan con la seguridad de
        Mercado Pago; Marli Libros no almacena datos de tarjetas en sus propios servidores.
      </p>
    </InfoPage>
  );
}
