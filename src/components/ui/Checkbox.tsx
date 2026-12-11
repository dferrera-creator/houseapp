import { useId } from 'react';
import { cn } from './cn';

export type CheckboxProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'id' | 'type'> & {
  label: string;
  hint?: string;
};

export function Checkbox({ label, hint, className, ...rest }: CheckboxProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div className="flex items-start gap-3">
      <input
        id={id}
        type="checkbox"
        aria-describedby={hintId}
        className={cn('mt-1 size-6 shrink-0 accent-pino', className)}
        {...rest}
      />
      <div className="flex flex-col">
        <label htmlFor={id} className="min-h-8 py-0.5">
          {label}
        </label>
        {hint && (
          <p id={hintId} className="text-ayuda text-niebla">
            {hint}
          </p>
        )}
      </div>
    </div>
  );
}
