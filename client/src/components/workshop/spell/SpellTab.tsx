// hooks
import useSpellTab from '@/hooks/workshop/spell/useSpellTab';
import type { UnsavedGuard } from '@/hooks/global/useUnsavedGuard';

// components
import ModuleSection from '@/components/workshop/shared/ModuleSection';
import SpellForm from '@/components/workshop/spell/SpellForm';

interface Props {
  contentPath: string;
  guard: UnsavedGuard;
  onChanged: () => void;
}

export default function SpellTab({ contentPath, guard, onChanged }: Props): React.JSX.Element {
  const { tab, describe } = useSpellTab(contentPath, guard, onChanged);

  return (
    <ModuleSection module="spell" tab={tab} guard={guard} describe={describe}>
      <SpellForm />
    </ModuleSection>
  );
}
