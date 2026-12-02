import clsx from 'clsx';
import { type ButtonHTMLAttributes } from 'react';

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
        'btn',
        sm && 'sm',
        wide && 'wide',
        variant === 'ghost' && 'ghost',
        variant === 'wa' && 'wa',
        variant === 'danger' && 'danger',
        (disabled) && 'off',
        className,
      )}
    >
      {children}
    </button>
  );
}
