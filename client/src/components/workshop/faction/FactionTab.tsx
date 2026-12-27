// hooks
import useFactionTab from '@/hooks/workshop/faction/useFactionTab';
import type { UnsavedGuard } from '@/hooks/global/useUnsavedGuard';

// components
import ModuleSection from '@/components/workshop/shared/ModuleSection';
import FactionForm from '@/components/workshop/faction/FactionForm';

interface Props {
  contentPath: string;
  guard: UnsavedGuard;
  onChanged: () => void;
}

export default function FactionTab({ contentPath, guard, onChanged }: Props): React.JSX.Element {
  const { tab, describe } = useFactionTab(contentPath, guard, onChanged);

  return (
    <ModuleSection module="faction" tab={tab} guard={guard} describe={describe}>
      <FactionForm />
    </ModuleSection>
  );
}
