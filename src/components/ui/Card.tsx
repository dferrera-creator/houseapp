import { cn } from './cn';
import { Icon, type IconName } from './Icon';

/** Superficie base: blanco, radio grande y sombra suave, sin borde. */
export function Card({ className, children, as: Tag = 'div' }: { className?: string; children: React.ReactNode; as?: 'div' | 'section' | 'li' | 'article' }) {
  return (
    <Tag className={cn('rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(20,32,30,.05),0_10px_28px_-14px_rgba(20,32,30,.18)] sm:p-5', className)}>
      {children}
    </Tag>
  );
}

/** Color de cada módulo: un tinte suave de fondo y un tono fuerte para el ícono. */
export const TINTS = {
  pino: 'bg-agua text-pino',
  azul: 'bg-[#e4eef6] text-[#2a5f8c]',
  morado: 'bg-[#eee8f6] text-[#6a3f9c]',
  naranja: 'bg-[#fbebe3] text-[#a44a24]',
  verde: 'bg-[#e1f1e8] text-nopal-texto',
  rosa: 'bg-[#f7e7f0] text-[#8c3b69]',
  rojo: 'bg-[#f9e6e8] text-jamaica-texto',
  ambar: 'bg-[#fdf0d8] text-[#8a5a05]',
} as const;
export type Tint = keyof typeof TINTS;

export function IconBadge({ name, tint = 'pino', size = 40, className }: { name: IconName; tint?: Tint; size?: number; className?: string }) {
  return (
    <span aria-hidden="true" className={cn('inline-flex shrink-0 items-center justify-center rounded-xl', TINTS[tint], className)} style={{ width: size, height: size }}>
      <Icon name={name} size={Math.round(size * 0.55)} />
    </span>
  );
}

const pills = {
  neutro: 'bg-[#eef1ef] text-niebla',
  ok: 'bg-[#e1f1e8] text-nopal-texto',
  alerta: 'bg-[#fdf0d8] text-[#7a4f04]',
  mal: 'bg-[#f9e6e8] text-jamaica-texto',
  info: 'bg-agua text-pino',
} as const;

/** Píldora de estado: siempre lleva texto; el color solo refuerza. */
export function Pill({ tone = 'neutro', children, className }: { tone?: keyof typeof pills; children: React.ReactNode; className?: string }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-ayuda font-semibold', pills[tone], className)}>{children}</span>;
}

/** Encabezado de pantalla: título grande, apoyo y una acción a la derecha. */
export function PageHeader({ title, lead, icon, tint = 'pino', action }: { title: string; lead?: string; icon?: IconName; tint?: Tint; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
      <div className="flex min-w-0 items-center gap-3">
        {icon && <IconBadge name={icon} tint={tint} size={48} />}
        <div className="min-w-0">
          <h1 className="text-titulo-2">{title}</h1>
          {lead && <p className="mt-0.5 text-niebla">{lead}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}
