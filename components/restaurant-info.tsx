import type { Restaurant } from '@/types/database';

function digitsOnly(s: string) {
  return s.replace(/[^0-9]/g, '');
}

export function RestaurantInfo({ restaurant }: { restaurant: Restaurant }) {
  const waNumber = restaurant.whatsapp_phone
    ? digitsOnly(restaurant.whatsapp_phone)
    : null;

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {restaurant.address ? (
        <InfoCard label="Dirección">
          <p>{restaurant.address}</p>
          {restaurant.city ? (
            <p className="text-charcoal-soft text-sm">{restaurant.city}</p>
          ) : null}
        </InfoCard>
      ) : null}

      <InfoCard label="Horario">
        <p>Comidas · 13:00 – 15:00</p>
        <p>Cenas · 20:00 – 23:00</p>
      </InfoCard>

      <div className="flex flex-wrap gap-2 sm:col-span-2">
        {restaurant.phone ? (
          <a
            href={`tel:${digitsOnly(restaurant.phone)}`}
            className="inline-flex items-center gap-2 rounded-2xl border border-charcoal/10 bg-cream-soft px-4 py-2.5 text-sm font-medium text-charcoal hover:bg-cream"
          >
            Llamar · {restaurant.phone}
          </a>
        ) : null}
        {waNumber ? (
          <a
            href={`https://wa.me/${waNumber}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-2xl bg-olive px-4 py-2.5 text-sm font-medium text-cream hover:bg-olive-dark"
          >
            WhatsApp
          </a>
        ) : null}
        {restaurant.google_maps_url ? (
          <a
            href={restaurant.google_maps_url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-2xl border border-charcoal/10 bg-cream-soft px-4 py-2.5 text-sm font-medium text-charcoal hover:bg-cream"
          >
            Cómo llegar
          </a>
        ) : null}
      </div>
    </div>
  );
}

function InfoCard({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-charcoal/10 bg-cream-soft p-4">
      <p className="text-xs uppercase tracking-wider text-charcoal-soft">{label}</p>
      <div className="mt-1 text-charcoal">{children}</div>
    </div>
  );
}
