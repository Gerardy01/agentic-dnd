// hooks
import useNpcTab from '@/hooks/workshop/npc/useNpcTab';
import type { UnsavedGuard } from '@/hooks/global/useUnsavedGuard';

// components
import ModuleSection from '@/components/workshop/shared/ModuleSection';
import NpcForm from '@/components/workshop/npc/NpcForm';

interface Props {
  blueprintId: number;
  guard: UnsavedGuard;
  onChanged: () => void;
}

export default function NpcTab({ blueprintId, guard, onChanged }: Props): React.JSX.Element {
  const { tab, describe, races, pois } = useNpcTab(blueprintId, guard, onChanged);

  return (
    <ModuleSection module="npc" tab={tab} guard={guard} describe={describe}>
      <NpcForm races={races} pois={pois} />
    </ModuleSection>
  );
}
