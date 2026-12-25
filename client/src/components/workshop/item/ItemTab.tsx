// hooks
import useItemTab from '@/hooks/workshop/item/useItemTab';
import type { UnsavedGuard } from '@/hooks/global/useUnsavedGuard';

// components
import ModuleSection from '@/components/workshop/shared/ModuleSection';
import ItemForm from '@/components/workshop/item/ItemForm';

interface Props {
  blueprintId: number;
  guard: UnsavedGuard;
  onChanged: () => void;
}

export default function ItemTab({ blueprintId, guard, onChanged }: Props): React.JSX.Element {
  const { tab, describe } = useItemTab(blueprintId, guard, onChanged);

  return (
    <ModuleSection module="item" tab={tab} guard={guard} describe={describe}>
      <ItemForm />
    </ModuleSection>
  );
}
