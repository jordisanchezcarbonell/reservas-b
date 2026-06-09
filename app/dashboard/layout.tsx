import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { LogoutButton } from './logout-button';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = createSupabaseServerClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) redirect('/login');

  const { data: link } = await supabase
    .from('restaurant_users')
    .select('restaurant_id, restaurants(name, slug)')
    .eq('user_id', userData.user.id)
    .maybeSingle();

  if (!link) {
    return (
      <main className="min-h-screen flex items-center justify-center px-5 py-16">
        <div className="max-w-md text-center">
          <h1 className="font-serif text-2xl text-charcoal">
            Cuenta sin restaurante asignado
          </h1>
          <p className="mt-2 text-charcoal-soft">
            Tu usuario no está vinculado a ningún restaurante todavía. Pide al
            administrador que te añada a <code>restaurant_users</code>.
          </p>
          <LogoutButton />
        </div>
      </main>
    );
  }

  const restaurantName =
    (link as { restaurants?: { name?: string; slug?: string } }).restaurants?.name ??
    'Tu restaurante';
  const restaurantSlug =
    (link as { restaurants?: { name?: string; slug?: string } }).restaurants?.slug;

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-charcoal/10 bg-cream">
        <div className="mx-auto max-w-5xl px-5 py-4 flex items-center justify-between gap-4 flex-wrap">
          <div>
            <p className="text-xs uppercase tracking-wider text-charcoal-soft">
              Panel · {restaurantName}
            </p>
            <h1 className="font-serif text-xl text-charcoal">Reservas</h1>
          </div>
          <div className="flex items-center gap-2">
            {restaurantSlug ? (
              <Link
                href={`/r/${restaurantSlug}`}
                target="_blank"
                className="rounded-2xl border border-charcoal/15 bg-cream-soft px-3 py-2 text-sm font-medium text-charcoal hover:bg-cream-soft/70"
              >
                Ver web pública
              </Link>
            ) : null}
            <LogoutButton />
          </div>
        </div>
      </header>
      <div className="flex-1">{children}</div>
    </div>
  );
}
