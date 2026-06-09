import type { Restaurant } from '@/types/database';

export function RestaurantHero({ restaurant }: { restaurant: Restaurant }) {
  return (
    <section className="relative w-full overflow-hidden">
      <div
        className="h-[42vh] min-h-[280px] w-full bg-cover bg-center"
        style={{
          backgroundImage: restaurant.hero_image_url
            ? `linear-gradient(180deg, rgba(0,0,0,0.05) 0%, rgba(42,42,40,0.55) 100%), url(${restaurant.hero_image_url})`
            : 'linear-gradient(135deg, #C8553D 0%, #7A8B5B 100%)',
        }}
      />
      <div className="mx-auto max-w-3xl px-5 -mt-20 relative">
        <div className="rounded-2xl bg-cream p-6 shadow-warm sm:p-8">
          <p className="text-sm uppercase tracking-wider text-terracotta">
            {restaurant.city ?? 'Restaurante'}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl text-charcoal mt-2 leading-tight">
            {restaurant.name}
          </h1>
          {restaurant.description ? (
            <p className="mt-3 text-charcoal-soft leading-relaxed">
              {restaurant.description}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
