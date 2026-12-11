# Métrica central

**% de administradores que envían el plan semanal en al menos 3 de cada 4 semanas.**

Fuente: `public.plan_sends` (un registro por envío, manual o automático; `auto` lo distingue).
La semana es el lunes que se planea (`week_start`). Esta consulta corre en la base con acceso de servicio
(no hay tablero hasta la fase 7). Ventana: las 4 semanas que terminan en `:ref` (lunes de la última semana).

```sql
with ventana as (
  select h.id as household_id,
         count(distinct p.week_start) filter (
           where p.week_start between (:ref::date - 21) and :ref::date) as semanas
  from public.households h
  left join public.plan_sends p on p.household_id = h.id
  where h.created_at < (:ref::date - 21)::timestamptz   -- hogares con al menos 4 semanas de vida
  group by h.id
)
select count(*) filter (where semanas >= 3) * 100.0 / nullif(count(*), 0) as pct_hogares_meta,
       count(*) as hogares
from ventana;
```

Eventos relacionados en `product_events`: `plan_sent` (tiempo del ritual), `share_link_opened`
(el enlace se abre; sin token), `auto_plan_sent`, `monday_summary_sent`.

Los envíos automáticos cuentan para la métrica, pero conviene verla también solo con envíos manuales
(`where not auto`) para no inflarla: la intención es que el ritual ocurra, no que la app lo haga sola.
