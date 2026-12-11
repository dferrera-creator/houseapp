import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button, Checkbox, Dialog, Notice, Select, TextField, ToastProvider, useToast } from '@/components/ui';

afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('Button', () => {
  it('es type=button por defecto y no envía formularios sin querer', () => {
    render(<Button>Guardar</Button>);
    expect(screen.getByRole('button', { name: 'Guardar' })).toHaveAttribute('type', 'button');
  });
  it('en pending se bloquea y se anuncia ocupado', () => {
    render(<Button pending>Guardar</Button>);
    const b = screen.getByRole('button', { name: 'Guardar' });
    expect(b).toBeDisabled();
    expect(b).toHaveAttribute('aria-busy', 'true');
  });
  it('se activa con teclado (Enter y espacio)', async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    render(<Button onClick={onClick}>Enviar plan</Button>);
    await user.tab();
    expect(screen.getByRole('button')).toHaveFocus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(onClick).toHaveBeenCalledTimes(2);
  });
  it('la variante acción usa cempasúchil con texto tinta', () => {
    render(<Button variant="accion">Enviar plan</Button>);
    const cls = screen.getByRole('button').className;
    expect(cls).toContain('bg-cempasuchil');
    expect(cls).toContain('text-tinta');
  });
});

describe('TextField', () => {
  it('asocia etiqueta, ayuda y error con el campo', () => {
    render(<TextField label="Correo" hint="Te enviamos un código" error="Escribe un correo válido, por ejemplo ana@correo.com" />);
    const input = screen.getByLabelText('Correo');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    const described = input.getAttribute('aria-describedby')!.split(' ');
    expect(described).toHaveLength(2);
    expect(document.getElementById(described[1]!)).toHaveTextContent('Escribe un correo válido');
  });
  it('sin error no marca inválido', () => {
    render(<TextField label="Correo" />);
    expect(screen.getByLabelText('Correo')).not.toHaveAttribute('aria-invalid');
  });
});

describe('Select y Checkbox', () => {
  it('Select expone opciones y cambia con teclado', async () => {
    const user = userEvent.setup();
    render(<Select label="Rol" options={[{ value: 'member', label: 'Integrante' }, { value: 'staff', label: 'Personal de apoyo' }]} />);
    await user.selectOptions(screen.getByLabelText('Rol'), 'staff');
    expect(screen.getByLabelText('Rol')).toHaveValue('staff');
  });
  it('Checkbox se marca con espacio', async () => {
    const user = userEvent.setup();
    render(<Checkbox label="Tianguis" />);
    await user.tab();
    await user.keyboard(' ');
    expect(screen.getByLabelText('Tianguis')).toBeChecked();
  });
});

describe('Notice', () => {
  it('los errores usan role=alert y los demás role=status', () => {
    render(<><Notice tone="error" title="No se pudo">Revisa tu conexión</Notice><Notice title="Listo" /></>);
    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo');
    expect(screen.getByRole('status')).toHaveTextContent('Listo');
  });
});

describe('Toast', () => {
  it('anuncia el mensaje y lo retira solo', () => {
    vi.useFakeTimers();
    function Trigger() {
      const t = useToast();
      return <Button onClick={() => t.show('Enlace copiado')}>Copiar</Button>;
    }
    render(<ToastProvider durationMs={1000}><Trigger /></ToastProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Copiar' }));
    expect(screen.getByRole('status')).toHaveTextContent('Enlace copiado');
    act(() => { vi.advanceTimersByTime(1100); });
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    vi.useRealTimers();
  });
});

describe('Dialog', () => {
  it('abre el diálogo con título accesible y se cierra con su botón', async () => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.setAttribute('open', ''); };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.removeAttribute('open'); this.dispatchEvent(new Event('close')); };
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<Dialog open onClose={onClose} title="Invitar a Ana" closeLabel="Cerrar"><p>Contenido</p></Dialog>);
    expect(screen.getByRole('dialog', { name: 'Invitar a Ana' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(onClose).toHaveBeenCalled();
  });
});
