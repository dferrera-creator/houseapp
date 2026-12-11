import { useId } from 'react';
import { cn } from './cn';

export type TextFieldProps = React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string;
  /** Qué pasó y cómo arreglarlo. */
  error?: string;
};

export function TextField({ label, hint, error, className, id: idProp, ...rest }: TextFieldProps) {
  const autoId = useId();
  const id = idProp ?? autoId;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {hint && (
        <p id={hintId} className="text-ayuda text-niebla">
          {hint}
        </p>
      )}
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}
        className={cn(
          'min-h-11 rounded-base border-2 bg-papel px-3 py-2 text-tinta placeholder:text-niebla',
          error ? 'border-jamaica' : 'border-niebla',
          className,
        )}
        {...rest}
      />
      {error && (
        <p id={errorId} className="text-ayuda text-jamaica">
          {error}
        </p>
      )}
    </div>
  );
}
