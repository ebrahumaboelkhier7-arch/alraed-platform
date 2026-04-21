import React, { forwardRef, type ElementType, type HTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';

type UiTone = 'primary' | 'secondary' | 'accent' | 'neutral' | 'success' | 'warning' | 'danger';
type UiVariant = 'solid' | 'soft' | 'outline' | 'ghost';

const cx = (...values: Array<string | false | null | undefined>) => values.filter(Boolean).join(' ');

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: UiVariant;
  size?: 'sm' | 'md' | 'lg' | 'icon';
  loading?: boolean;
  icon?: ReactNode;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = 'solid', size = 'md', loading = false, icon, children, disabled, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      className={cx('ui-button', `ui-button--${variant}`, `ui-button--${size}`, className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <span className="ui-button__spinner" aria-hidden="true" /> : icon ? <span className="ui-button__icon">{icon}</span> : null}
      {children ? <span className="ui-button__label">{children}</span> : null}
    </button>
  );
});

export type CardProps<T extends ElementType = 'div'> = {
  as?: T;
  variant?: 'default' | 'elevated' | 'soft';
  interactive?: boolean;
  children?: ReactNode;
  className?: string;
} & Omit<React.ComponentPropsWithoutRef<T>, 'as' | 'className' | 'children'>;

export function Card<T extends ElementType = 'div'>({
  as,
  variant = 'default',
  interactive = false,
  className,
  children,
  ...props
}: CardProps<T>) {
  const Component = (as || 'div') as ElementType;
  return <Component className={cx('ui-card', `ui-card--${variant}`, interactive && 'ui-card--interactive', className)} {...props}>{children}</Component>;
}

export type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  hint?: string;
  error?: string;
  wrapperClassName?: string;
};

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, className, wrapperClassName, id, ...props },
  ref,
) {
  const inputId = id || props.name;
  return (
    <div className={cx('ui-field', wrapperClassName)}>
      {label ? <label htmlFor={inputId} className="ui-field__label">{label}</label> : null}
      <input ref={ref} id={inputId} className={cx('ui-input', error && 'ui-input--error', className)} {...props} />
      {error ? <p className="ui-field__hint ui-field__hint--error">{error}</p> : hint ? <p className="ui-field__hint">{hint}</p> : null}
    </div>
  );
});

export type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  tone?: UiTone;
  variant?: 'soft' | 'outline';
  icon?: ReactNode;
};

export function Badge({ className, tone = 'neutral', variant = 'soft', icon, children, ...props }: BadgeProps) {
  return (
    <span className={cx('ui-badge', `ui-badge--${tone}`, `ui-badge--${variant}`, className)} {...props}>
      {icon ? <span className="ui-badge__icon">{icon}</span> : null}
      <span className="ui-badge__label">{children}</span>
    </span>
  );
}
