// hooks
import useFactionTab from '@/hooks/workshop/faction/useFactionTab';
import type { UnsavedGuard } from '@/hooks/global/useUnsavedGuard';

// components
import ModuleSection from '@/components/workshop/shared/ModuleSection';
import FactionForm from '@/components/workshop/faction/FactionForm';

interface Props {
  blueprintId: number;
  guard: UnsavedGuard;
  onChanged: () => void;
}

export default function FactionTab({ blueprintId, guard, onChanged }: Props): React.JSX.Element {
  const { tab, describe } = useFactionTab(blueprintId, guard, onChanged);

  return (
    <ModuleSection module="faction" tab={tab} guard={guard} describe={describe}>
      <FactionForm />
    </ModuleSection>
  );
}
