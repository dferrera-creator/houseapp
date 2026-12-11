import { getTranslations } from 'next-intl/server';
import { Campana, type NoticeItem } from '@/components/Campana';
import { createClient } from '@/lib/db/server';
import { loadNotices } from '@/lib/notificaciones/data';

/** Lee los avisos del hogar y se los pasa a la campana. Si algo falla, la campana sale vacía: nunca rompe la pantalla. */
export async function Notificaciones() {
  const t = await getTranslations('bell.items');
  const tc = await getTranslations('finance.categories');
  let items: NoticeItem[] = [];
  try {
    const db = await createClient();
    const { data: me } = await db
      .from('household_members')
      .select('role, households(id, timezone)')
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();
    const hh = me?.households as unknown as { id: string; timezone: string } | undefined;
    if (me && hh) {
      const list = await loadNotices(db, hh, me.role as 'admin' | 'member' | 'staff');
      items = list.map((n) => ({
        key: n.key,
        text: t(n.msg, n.msg.startsWith('budget') ? { ...n.values, cat: tc(String(n.values.cat)) } : n.values),
        icon: n.icon,
        tint: n.tint,
        href: n.href,
        read: n.read,
        tone: n.tone,
      }));
    }
  } catch (e) {
    console.error('notificaciones:', e instanceof Error ? e.message : e);
  }
  return <Campana items={items} />;
}
