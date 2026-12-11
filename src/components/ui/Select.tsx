import { useId } from 'react';
import { cn } from './cn';

export type SelectOption = { value: string; label: string };

export type SelectProps = Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'id'> & {
  label: string;
  options: SelectOption[];
  hint?: string;
  error?: string;
};

export function Select({ label, options, hint, error, className, ...rest }: SelectProps) {
  const id = useId();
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
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}
        className={cn(
          'min-h-11 rounded-xl border border-[#84918e] bg-white px-3.5 py-2 text-tinta shadow-[inset_0_1px_1px_rgba(20,32,30,.04)]',
          error && 'border-jamaica ring-1 ring-jamaica',
          className,
        )}
        {...rest}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {error && (
        <p id={errorId} className="text-ayuda text-jamaica">
          {error}
        </p>
      )}
    </div>
  );
}
