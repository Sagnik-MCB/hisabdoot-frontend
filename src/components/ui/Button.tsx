import { type ButtonHTMLAttributes } from 'react';
import clsx from 'clsx';

type ButtonVariant = 'primary' | 'ghost' | 'danger' | 'wa';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  sm?: boolean;
  wide?: boolean;
}

export default function Button({
  variant = 'primary',
  sm = false,
  wide = false,
  className,
  children,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      disabled={disabled}
      className={clsx(
        // Base
        'inline-flex items-center justify-center gap-2 font-medium rounded-xl',
        'transition-all duration-150 select-none cursor-pointer',
        'active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2',
        // Size
        sm
          ? 'text-[13px] px-3 py-1.5 rounded-lg'
          : 'text-[15px] px-5 py-3',
        // Width
        wide && 'w-full',
        // Variants
        variant === 'primary' && [
          'text-white',
          'focus-visible:outline-[var(--brand)]',
          disabled
            ? 'bg-[var(--line)] text-[var(--mute)] cursor-not-allowed active:scale-100'
            : 'bg-[var(--brand)] hover:bg-[var(--brand-light)] active:bg-[var(--brand)]',
        ],
        variant === 'ghost' && [
          'bg-transparent border border-[var(--brand)] text-[var(--brand)]',
          'focus-visible:outline-[var(--brand)]',
          disabled
            ? 'border-[var(--line)] text-[var(--mute)] cursor-not-allowed active:scale-100'
            : 'hover:bg-[var(--tint)]',
        ],
        variant === 'danger' && [
          'bg-transparent text-[var(--neg)]',
          'focus-visible:outline-[var(--neg)]',
          disabled
            ? 'text-[var(--mute)] cursor-not-allowed active:scale-100'
            : 'hover:bg-red-50',
        ],
        variant === 'wa' && [
          'bg-[var(--mint)] text-[var(--brand)]',
          'focus-visible:outline-[var(--brand)]',
          disabled
            ? 'opacity-50 cursor-not-allowed active:scale-100'
            : 'hover:brightness-95',
        ],
        className,
      )}
    >
      {children}
    </button>
  );
}
