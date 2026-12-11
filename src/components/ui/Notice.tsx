import { cn } from './cn';

export type NoticeTone = 'info' | 'exito' | 'error';

const tones: Record<NoticeTone, string> = {
  info: 'border-pino bg-agua text-tinta',
  exito: 'border-nopal bg-agua text-tinta',
  error: 'border-jamaica bg-agua text-tinta',
};

/** Aviso en línea. Los errores se anuncian de inmediato (role=alert); el resto de forma amable. */
export function Notice({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: NoticeTone;
  title?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn('rounded-base border-s-4 px-4 py-3', tones[tone], className)}
    >
      {title && <p className="font-semibold">{title}</p>}
      {children && <div className="text-tinta">{children}</div>}
    </div>
  );
}
