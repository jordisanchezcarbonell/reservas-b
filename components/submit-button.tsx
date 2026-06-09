'use client';

import clsx from 'clsx';

type Props = {
  children: React.ReactNode;
  pending?: boolean;
  pendingLabel?: string;
  className?: string;
  disabled?: boolean;
};

export function SubmitButton({
  children,
  pending,
  pendingLabel,
  className,
  disabled,
}: Props) {
  return (
    <button
      type="submit"
      disabled={disabled || pending}
      className={clsx(
        'rounded-2xl bg-terracotta px-5 py-3 text-cream font-medium transition',
        'hover:bg-terracotta-dark disabled:opacity-60 disabled:cursor-not-allowed',
        className,
      )}
    >
      {pending ? (pendingLabel ?? 'Enviando…') : children}
    </button>
  );
}
