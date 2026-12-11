import type { Category, Unit } from './types';

/**
 * Catálogo base de despensa para una familia mexicana. Los nombres viven en
 * messages/es-MX.json (catalog.<id>); aquí solo van las reglas.
 *
 * Cantidades: `perPerson` es por semana y por "persona equivalente" (un adulto = 1,
 * un niño pesa menos según su edad). `perKid` aplica solo a niños en un rango de edad
 * y reemplaza a `perPerson`. El resultado se redondea hacia arriba a múltiplos de `step`.
 *
 * Tiendas: `tianguis: true` significa que se consigue en tianguis o mercado. Todo se
 * consigue en el súper. Con preferencia "solo tianguis", lo que no se consigue ahí
 * se omite salvo que sea `essential`, que se manda al súper.
 *
 * Prioridad: 1 esencial, 2 habitual, 3 extra. Si la lista pasa del tope, se recorta
 * desde el final empezando por la prioridad 3.
 *
 * ⚠️ Es una propuesta inicial: la persona dueña del producto la revisa (fase 1, T2).
 */
export type CatalogItem = {
  id: string;
  category: Category;
  tianguis: boolean;
  essential?: boolean;
  unit: Unit;
  step: number;
  priority: 1 | 2 | 3;
} & (
  | { perPerson: number; perKid?: undefined }
  | { perKid: { minAge: number; maxAge: number; qty: number }; perPerson?: undefined }
);

const v = (id: string, perPerson: number, step: number, unit: Unit, priority: 1 | 2 | 3, tianguis = true, essential = false): CatalogItem =>
  ({ id, category: 'verduras', perPerson, step, unit, priority, tianguis, essential });

export const CATALOG: CatalogItem[] = [
  // Niños pequeños y escolares primero: si aplican, nunca se recortan.
  { id: 'panales', category: 'bebes', tianguis: false, essential: true, unit: 'paq', step: 1, priority: 1, perKid: { minAge: 0, maxAge: 2, qty: 1 } },
  { id: 'toallitas', category: 'bebes', tianguis: false, essential: true, unit: 'paq', step: 1, priority: 1, perKid: { minAge: 0, maxAge: 2, qty: 1 } },
  { id: 'papillas', category: 'bebes', tianguis: false, essential: true, unit: 'pza', step: 1, priority: 1, perKid: { minAge: 0, maxAge: 1, qty: 5 } },
  { id: 'snackLonche', category: 'lonche', tianguis: false, unit: 'paq', step: 1, priority: 1, perKid: { minAge: 3, maxAge: 17, qty: 2 } },
  { id: 'jugoLonche', category: 'lonche', tianguis: false, unit: 'pza', step: 1, priority: 1, perKid: { minAge: 3, maxAge: 17, qty: 5 } },

  // Verduras
  v('jitomate', 0.5, 0.5, 'kg', 1),
  v('cebolla', 0.25, 0.5, 'kg', 1),
  v('aguacate', 1.5, 1, 'pza', 1),
  v('limon', 0.25, 0.5, 'kg', 1),
  v('papa', 0.4, 0.5, 'kg', 1),
  v('zanahoria', 0.25, 0.5, 'kg', 2),
  v('calabacita', 0.3, 0.5, 'kg', 2),
  v('chileSerrano', 0.1, 0.25, 'kg', 2),
  v('ajo', 0.25, 1, 'pza', 2),
  v('cilantro', 0.25, 1, 'pza', 2),
  v('lechuga', 0.3, 1, 'pza', 3),
  v('nopales', 0.25, 0.5, 'kg', 3),
  // Frutas
  { id: 'platano', category: 'frutas', tianguis: true, unit: 'kg', step: 0.5, priority: 1, perPerson: 0.5 },
  { id: 'manzana', category: 'frutas', tianguis: true, unit: 'kg', step: 0.5, priority: 2, perPerson: 0.4 },
  { id: 'naranja', category: 'frutas', tianguis: true, unit: 'kg', step: 0.5, priority: 2, perPerson: 0.4 },
  { id: 'frutaTemporada', category: 'frutas', tianguis: true, unit: 'kg', step: 0.5, priority: 2, perPerson: 0.4 },
  { id: 'papaya', category: 'frutas', tianguis: true, unit: 'pza', step: 1, priority: 3, perPerson: 0.15 },
  // Carnes y huevo
  { id: 'huevo', category: 'carnes', tianguis: true, unit: 'pza', step: 6, priority: 1, perPerson: 5 },
  { id: 'pollo', category: 'carnes', tianguis: true, unit: 'kg', step: 0.5, priority: 1, perPerson: 0.4 },
  { id: 'carneMolida', category: 'carnes', tianguis: true, unit: 'kg', step: 0.5, priority: 2, perPerson: 0.2 },
  { id: 'bistec', category: 'carnes', tianguis: true, unit: 'kg', step: 0.5, priority: 2, perPerson: 0.2 },
  { id: 'jamon', category: 'carnes', tianguis: false, unit: 'paq', step: 1, priority: 2, perPerson: 0.25 },
  { id: 'pescado', category: 'carnes', tianguis: true, unit: 'kg', step: 0.5, priority: 3, perPerson: 0.15 },
  { id: 'salchichas', category: 'carnes', tianguis: false, unit: 'paq', step: 1, priority: 3, perPerson: 0.25 },
  // Lácteos
  { id: 'leche', category: 'lacteos', tianguis: false, essential: true, unit: 'l', step: 1, priority: 1, perPerson: 1.5 },
  { id: 'quesoFresco', category: 'lacteos', tianguis: true, unit: 'kg', step: 0.25, priority: 1, perPerson: 0.12 },
  { id: 'yogurt', category: 'lacteos', tianguis: false, unit: 'pza', step: 1, priority: 2, perPerson: 2 },
  { id: 'crema', category: 'lacteos', tianguis: true, unit: 'pza', step: 1, priority: 2, perPerson: 0.25 },
  { id: 'mantequilla', category: 'lacteos', tianguis: false, unit: 'pza', step: 1, priority: 3, perPerson: 0.25 },
  // Tortillas y pan
  { id: 'tortillas', category: 'panaderia', tianguis: true, unit: 'kg', step: 0.5, priority: 1, perPerson: 0.5 },
  { id: 'bolillos', category: 'panaderia', tianguis: true, unit: 'pza', step: 4, priority: 2, perPerson: 3 },
  { id: 'panCaja', category: 'panaderia', tianguis: false, unit: 'pza', step: 1, priority: 2, perPerson: 0.34 },
  { id: 'panDulce', category: 'panaderia', tianguis: true, unit: 'pza', step: 2, priority: 3, perPerson: 2 },
  // Despensa
  { id: 'frijol', category: 'despensa', tianguis: true, unit: 'kg', step: 0.5, priority: 1, perPerson: 0.15 },
  { id: 'arroz', category: 'despensa', tianguis: true, unit: 'kg', step: 0.5, priority: 1, perPerson: 0.15 },
  { id: 'aceite', category: 'despensa', tianguis: false, essential: true, unit: 'l', step: 1, priority: 1, perPerson: 0.15 },
  { id: 'azucar', category: 'despensa', tianguis: true, unit: 'kg', step: 0.5, priority: 2, perPerson: 0.1 },
  { id: 'pastaSopa', category: 'despensa', tianguis: false, unit: 'paq', step: 1, priority: 2, perPerson: 0.5 },
  { id: 'cafe', category: 'despensa', tianguis: false, unit: 'pza', step: 1, priority: 2, perPerson: 0.25 },
  { id: 'avena', category: 'despensa', tianguis: false, unit: 'pza', step: 1, priority: 2, perPerson: 0.25 },
  { id: 'sal', category: 'despensa', tianguis: true, unit: 'pza', step: 1, priority: 3, perPerson: 0.1 },
  { id: 'atun', category: 'despensa', tianguis: false, unit: 'pza', step: 1, priority: 3, perPerson: 0.75 },
  { id: 'caldoPollo', category: 'despensa', tianguis: false, unit: 'pza', step: 1, priority: 3, perPerson: 0.25 },
  { id: 'cereal', category: 'despensa', tianguis: false, unit: 'pza', step: 1, priority: 3, perPerson: 0.25 },
  { id: 'galletas', category: 'despensa', tianguis: false, unit: 'paq', step: 1, priority: 3, perPerson: 0.5 },
  { id: 'lentejas', category: 'despensa', tianguis: true, unit: 'kg', step: 0.5, priority: 3, perPerson: 0.1 },
  // Bebidas
  { id: 'agua', category: 'bebidas', tianguis: false, essential: true, unit: 'pza', step: 1, priority: 2, perPerson: 0.34 },
  // Limpieza
  { id: 'papelHigienico', category: 'limpieza', tianguis: false, essential: true, unit: 'paq', step: 1, priority: 1, perPerson: 0.25 },
  { id: 'jabonTrastes', category: 'limpieza', tianguis: false, essential: true, unit: 'pza', step: 1, priority: 2, perPerson: 0.25 },
  { id: 'detergente', category: 'limpieza', tianguis: false, essential: true, unit: 'pza', step: 1, priority: 2, perPerson: 0.25 },
  { id: 'cloro', category: 'limpieza', tianguis: false, unit: 'pza', step: 1, priority: 3, perPerson: 0.25 },
  { id: 'limpiador', category: 'limpieza', tianguis: false, unit: 'pza', step: 1, priority: 3, perPerson: 0.25 },
  { id: 'bolsasBasura', category: 'limpieza', tianguis: false, unit: 'paq', step: 1, priority: 3, perPerson: 0.25 },
  // Higiene
  { id: 'jabonBano', category: 'higiene', tianguis: false, essential: true, unit: 'pza', step: 1, priority: 2, perPerson: 0.5 },
  { id: 'pastaDental', category: 'higiene', tianguis: false, unit: 'pza', step: 1, priority: 3, perPerson: 0.25 },
  { id: 'shampoo', category: 'higiene', tianguis: false, unit: 'pza', step: 1, priority: 3, perPerson: 0.25 },
];
