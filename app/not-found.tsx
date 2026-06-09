import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="min-h-screen flex items-center justify-center px-5 py-16">
      <div className="max-w-md text-center">
        <p className="text-sm uppercase tracking-wider text-terracotta">404</p>
        <h1 className="mt-2 font-serif text-3xl text-charcoal">
          No encontramos lo que buscas
        </h1>
        <p className="mt-2 text-charcoal-soft">
          El restaurante o la página puede haber sido movida o no existir.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center rounded-2xl border border-charcoal/15 bg-cream-soft px-5 py-3 text-charcoal font-medium hover:bg-cream-soft/70"
        >
          Volver al inicio
        </Link>
      </div>
    </main>
  );
}
