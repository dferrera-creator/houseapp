import { cn } from './cn';

export type ButtonVariant = 'accion' | 'primario' | 'secundario' | 'discreto';

/**
 * `accion` es el cempasúchil con texto tinta: solo uno por pantalla.
 * El resto de acciones usa `primario`, `secundario` o `discreto`.
 */
const variants: Record<ButtonVariant, string> = {
  accion: 'bg-cempasuchil text-tinta hover:brightness-95 active:brightness-90',
  primario: 'bg-pino text-papel hover:bg-pino/90 active:bg-pino/80 sobre-pino',
  secundario: 'bg-transparent text-pino border-2 border-pino hover:bg-agua active:bg-agua/70',
  discreto: 'bg-transparent text-pino underline underline-offset-4 hover:bg-agua min-h-9 px-2',
};

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  /** Mientras se procesa: bloquea el botón y lo anuncia como ocupado. */
  pending?: boolean;
};

export function Button({
  variant = 'primario',
  pending = false,
  className,
  type = 'button',
  disabled,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      className={cn(
        'inline-flex min-h-11 items-center justify-center gap-2 rounded-base px-5 py-2 font-semibold',
        'transition-colors disabled:cursor-not-allowed disabled:opacity-60',
        variants[variant],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
