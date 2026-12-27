import { Form } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';
import useClassSpellsSection from '@/hooks/workshop/class/useClassSpellsSection';

// components
import SpellPicker from '@/components/workshop/class/SpellPicker';
import { formStyles } from '@/components/workshop/shared/formStyles';

// interfaces
import type { WorkshopSpell } from '@/models/workshopInterfaces';

export default function ClassSpellsSection({ spells }: { spells: WorkshopSpell[] }): React.JSX.Element {
  const { canCast } = useClassSpellsSection();
  const { t } = useTranslation();

  if (!canCast) return <p style={formStyles.hint}>{t('workshop.fields.spellsNeedCasting')}</p>;

  return (
    <Form.Item name="spellIds">
      <SpellPicker spells={spells} />
    </Form.Item>
  );
}
