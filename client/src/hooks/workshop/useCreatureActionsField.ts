import type { FormListProps } from 'antd/es/form';
import { useTranslation } from 'react-i18next';

// interfaces
import type { CreatureActionBody } from '@/models/workshopInterfaces';

interface UseCreatureActionsFieldReturn {
  rules: FormListProps['rules'];
}

export default function useCreatureActionsField(requireAttack: boolean): UseCreatureActionsFieldReturn {
  const { t } = useTranslation();

  const validator = async (_: unknown, actions: Partial<CreatureActionBody>[] | undefined): Promise<void> => {
    const list = actions ?? [];
    const isMissingReach = list.some(
      (action) =>
        (action?.kind === 'attack' || action?.kind === 'save') &&
        action.reachFeet == null &&
        action.rangeFeet == null
    );
    if (isMissingReach) throw new Error(t('workshop.fields.reachOrRange'));

    if (requireAttack && !list.some((action) => action?.kind === 'attack')) {
      throw new Error(t('workshop.fields.attackRequired'));
    }
  };

  return { rules: [{ validator }] };
}
