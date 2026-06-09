'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const supabase = createSupabaseBrowserClient();
      const { error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (authError) {
        setError('Email o contraseña incorrectos');
        return;
      }
      router.push('/dashboard');
      router.refresh();
    });
  };

  return (
    <main className="min-h-screen flex items-center justify-center px-5 py-16">
      <div className="w-full max-w-sm">
        <Link href="/" className="text-sm text-charcoal-soft hover:underline">
          ← Volver
        </Link>
        <h1 className="mt-4 font-serif text-3xl text-charcoal">
          Entrar al panel
        </h1>
        <p className="mt-1 text-sm text-charcoal-soft">
          Sólo para restaurantes con cuenta.
        </p>

        <form
          onSubmit={handleSubmit}
          className="mt-6 rounded-2xl bg-cream-soft border border-charcoal/10 p-5 space-y-4"
        >
          <label className="block">
            <span className="block text-sm font-medium text-charcoal mb-1.5">Email</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="form-input"
            />
          </label>

          <label className="block">
            <span className="block text-sm font-medium text-charcoal mb-1.5">Contraseña</span>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="form-input"
            />
          </label>

          {error ? (
            <div className="rounded-2xl bg-terracotta/10 border border-terracotta/30 px-3 py-2 text-sm text-terracotta-dark">
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={isPending}
            className="w-full rounded-2xl bg-terracotta px-5 py-3 text-cream font-medium hover:bg-terracotta-dark disabled:opacity-60"
          >
            {isPending ? 'Entrando…' : 'Entrar'}
          </button>
        </form>
      </div>
    </main>
  );
}
