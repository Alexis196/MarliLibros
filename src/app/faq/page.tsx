import type { Metadata } from 'next';
import { InfoPage } from '@/components/InfoPage';
import { jsonLd } from '@/lib/site';

const FAQS = [
  {
    q: '¿Cómo hago un pedido?',
    a: 'Elegí los libros que querés desde el catálogo, agregalos al carrito y completá el checkout con tus datos de envío y pago.',
  },
  {
    q: '¿Qué medios de pago aceptan?',
    a: 'Aceptamos tarjetas de crédito y débito, y transferencia bancaria, todo procesado a través de Mercado Pago.',
  },
  {
    q: '¿Cuánto demora el envío?',
    a: 'Entre 24 y 48 horas hábiles en CABA y GBA. Para el resto del país, el plazo se informa en el checkout según tu código postal.',
  },
  {
    q: '¿Puedo cambiar o devolver un libro?',
    a: 'Sí, tenés 10 días corridos desde la recepción para solicitar un cambio o devolución, siempre que el producto esté en las mismas condiciones en que lo recibiste.',
  },
  {
    q: '¿Cómo sé si un libro está disponible?',
    a: 'Si el libro aparece en el catálogo, está disponible. Si una categoría muestra "Próximamente", significa que todavía no tenemos stock en esa categoría.',
  },
];

export const metadata: Metadata = {
  title: "Preguntas frecuentes",
  description: "Respuestas sobre pedidos, medios de pago, envíos y devoluciones en Marli Libros.",
  alternates: { canonical: '/faq' },
};

// Datos estructurados FAQPage: buscadores y asistentes de IA pueden citar estas respuestas.
const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQS.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
};

export default function FaqPage() {
  return (
    <InfoPage title="Preguntas frecuentes">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(faqJsonLd) }} />
      {FAQS.map(({ q, a }) => (
        <div key={q}>
          <h2>{q}</h2>
          <p>{a}</p>
        </div>
      ))}
    </InfoPage>
  );
}
