'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export function LogoutButton() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handleClick = () => {
    startTransition(async () => {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
      router.push('/login');
      router.refresh();
    });
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isPending}
      className="rounded-2xl border border-charcoal/15 bg-cream-soft px-3 py-2 text-sm font-medium text-charcoal hover:bg-cream-soft/70 disabled:opacity-60"
    >
      {isPending ? 'Saliendo…' : 'Salir'}
    </button>
  );
}
