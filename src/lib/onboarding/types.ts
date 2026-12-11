export type ShopPreference = 'tianguis' | 'super' | 'ambos';
export type Store = 'tianguis' | 'super';
export type Unit = 'kg' | 'pza' | 'l' | 'paq';

export type Category =
  | 'verduras'
  | 'frutas'
  | 'carnes'
  | 'lacteos'
  | 'panaderia'
  | 'despensa'
  | 'bebidas'
  | 'limpieza'
  | 'higiene'
  | 'bebes'
  | 'lonche';

export type Kid = { name: string; age: number };

export type Answers = {
  /** Personas que viven en casa, incluyendo a quien contesta. */
  size: number;
  kids: Kid[];
  shop: ShopPreference;
  /** 0 = domingo ... 6 = sábado */
  planDay: number;
};

export type SuggestedItem = {
  id: string;
  category: Category;
  store: Store;
  qty: number;
  unit: Unit;
};

export type EventKind = 'plan' | 'mandado' | 'escuela';
export type SuggestedEvent = {
  kind: EventKind;
  titleKey: 'plan' | 'mandadoTianguis' | 'mandadoSuper' | 'school';
  /** Nombre del niño para "Escuela de {name}". */
  name?: string;
  startsAt: string;
  endsAt: string;
  /** Índice en `answers.kids` del integrante dueño del evento. */
  kidIndex: number | null;
};
