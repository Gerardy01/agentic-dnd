// hooks
import useItemTab from '@/hooks/workshop/item/useItemTab';
import type { UnsavedGuard } from '@/hooks/global/useUnsavedGuard';

// components
import ModuleSection from '@/components/workshop/shared/ModuleSection';
import ItemForm from '@/components/workshop/item/ItemForm';

interface Props {
  contentPath: string;
  guard: UnsavedGuard;
  onChanged: () => void;
}

export default function ItemTab({ contentPath, guard, onChanged }: Props): React.JSX.Element {
  const { tab, describe } = useItemTab(contentPath, guard, onChanged);

  return (
    <ModuleSection module="item" tab={tab} guard={guard} describe={describe}>
      <ItemForm />
    </ModuleSection>
  );
}
