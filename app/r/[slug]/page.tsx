import { notFound } from 'next/navigation';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { RestaurantHero } from '@/components/restaurant-hero';
import { RestaurantInfo } from '@/components/restaurant-info';
import { ReservationForm } from '@/components/reservation-form';
import type { Restaurant } from '@/types/database';

type Props = { params: { slug: string } };

export const dynamic = 'force-dynamic';

export default async function RestaurantPage({ params }: Props) {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from('restaurants')
    .select('*')
    .eq('slug', params.slug)
    .eq('is_active', true)
    .maybeSingle();

  if (error) {
    console.error('[restaurant:page]', error);
  }
  if (!data) notFound();

  const restaurant = data as Restaurant;

  return (
    <main className="pb-20">
      <RestaurantHero restaurant={restaurant} />

      <div className="mx-auto max-w-3xl px-5 mt-8 space-y-8">
        <RestaurantInfo restaurant={restaurant} />

        <section>
          <h2 className="font-serif text-2xl text-charcoal mb-4">
            Reserva tu mesa
          </h2>
          <ReservationForm restaurantId={restaurant.id} />
        </section>
      </div>
    </main>
  );
}
