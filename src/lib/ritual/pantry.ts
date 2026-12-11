import { CATALOG } from '@/lib/onboarding/catalog';

/** Productos que casi toda casa tiene: despensa seca, limpieza e higiene esenciales. */
export const PANTRY_BASICS = CATALOG.filter(
  (i) => i.category === 'despensa' || (i.essential && (i.category === 'limpieza' || i.category === 'higiene')),
).map((i) => ({ id: i.id, category: i.category }));
