import Link from 'next/link';

export default function HomePage() {
  return (
    <main className="min-h-screen flex items-center justify-center px-5 py-16">
      <div className="max-w-xl text-center">
        <p className="text-sm uppercase tracking-wider text-terracotta">
          Reservas para restaurantes
        </p>
        <h1 className="mt-3 font-serif text-4xl sm:text-5xl text-charcoal leading-tight">
          La forma simple de aceptar reservas online
        </h1>
        <p className="mt-4 text-charcoal-soft leading-relaxed">
          Sin instalaciones, sin complicaciones. Una página, un formulario y un panel
          para gestionar tus reservas.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/r/casa-brava"
            className="inline-flex items-center rounded-2xl bg-terracotta px-5 py-3 text-cream font-medium hover:bg-terracotta-dark"
          >
            Ver demo · Casa Brava
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center rounded-2xl border border-charcoal/15 bg-cream-soft px-5 py-3 text-charcoal font-medium hover:bg-cream-soft/70"
          >
            Entrar al panel
          </Link>
        </div>

        <p className="mt-12 text-xs text-charcoal-soft">
          MVP listo para enseñar a restaurantes reales.
        </p>
      </div>
    </main>
  );
}
