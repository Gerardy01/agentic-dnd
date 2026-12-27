// hooks
import useRaceTab from '@/hooks/workshop/race/useRaceTab';
import type { UnsavedGuard } from '@/hooks/global/useUnsavedGuard';

// components
import ModuleSection from '@/components/workshop/shared/ModuleSection';
import RaceForm from '@/components/workshop/race/RaceForm';

interface Props {
  contentPath: string;
  guard: UnsavedGuard;
  onChanged: () => void;
}

export default function RaceTab({ contentPath, guard, onChanged }: Props): React.JSX.Element {
  const { tab, describe } = useRaceTab(contentPath, guard, onChanged);

  return (
    <ModuleSection module="race" tab={tab} guard={guard} describe={describe}>
      <RaceForm />
    </ModuleSection>
  );
}
