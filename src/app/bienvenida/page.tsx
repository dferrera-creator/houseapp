import { redirect } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { getMyHousehold } from '@/lib/household';
import { Wizard } from './Wizard';

export default async function BienvenidaPage() {
  const { household } = await getMyHousehold();
  if (!household) redirect('/crear-hogar');
  if (household.myRole !== 'admin') redirect('/hogar');
  if (household.onboarded) redirect('/semana');
  return (
    <AppShell signedIn>
      <Wizard householdId={household.id} />
    </AppShell>
  );
}
