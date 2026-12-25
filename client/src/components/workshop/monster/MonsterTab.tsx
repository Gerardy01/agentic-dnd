// hooks
import useMonsterTab from '@/hooks/workshop/monster/useMonsterTab';
import type { UnsavedGuard } from '@/hooks/global/useUnsavedGuard';

// components
import ModuleSection from '@/components/workshop/shared/ModuleSection';
import MonsterForm from '@/components/workshop/monster/MonsterForm';

interface Props {
  blueprintId: number;
  guard: UnsavedGuard;
  onChanged: () => void;
}

export default function MonsterTab({ blueprintId, guard, onChanged }: Props): React.JSX.Element {
  const { tab, describe } = useMonsterTab(blueprintId, guard, onChanged);

  return (
    <ModuleSection module="monster" tab={tab} guard={guard} describe={describe}>
      <MonsterForm />
    </ModuleSection>
  );
}
