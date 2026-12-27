import { Form } from 'antd';
import type { RuleObject } from 'antd/es/form';
import { useTranslation } from 'react-i18next';

// constants
import { MIN_SPELLS_KNOWN_AT_LEVEL_ONE } from '@/constants/workshopRules';

// utils
import { emptyProgression } from '@/utils/workshopMappers';

// interfaces
import type { LevelValue } from '@/models/workshopInterfaces';

interface UseSpellcastingSectionReturn {
  canCast: boolean;
  isPrepared: boolean;
  spellsKnownRules: RuleObject[];
  handleCastToggle: (on: boolean) => void;
  handlePreparationChange: (preparationType: string) => void;
}

export default function useSpellcastingSection(): UseSpellcastingSectionReturn {
  const form = Form.useFormInstance();
  const canCast = Form.useWatch('canCast', { form, preserve: true }) ?? false;
  const preparationType = Form.useWatch(['spellcastingProperties', 'preparationType'], { form, preserve: true });
  const { t } = useTranslation();

  return {
    canCast,
    isPrepared: preparationType === 'prepared',
    spellsKnownRules: [
      {
        validator: async (_, value: LevelValue[] | undefined) => {
          const atLevelOne = value?.find((entry) => entry.level === 1)?.value ?? 0;
          if (atLevelOne < MIN_SPELLS_KNOWN_AT_LEVEL_ONE) {
            throw new Error(t('workshop.fields.minSpellsKnown', { count: MIN_SPELLS_KNOWN_AT_LEVEL_ONE }));
          }
        },
      },
    ],
    handleCastToggle: (on) => {
      if (!on) form.setFieldValue('spellIds', []);
    },
    handlePreparationChange: (next) => {
      if (next === 'prepared') {
        form.setFieldValue(['spellcastingProperties', 'maxSpellKnown'], emptyProgression());
        form.setFieldValue(['spellcastingProperties', 'preparedLevelBonus'], 100);
      } else {
        form.setFieldValue(['spellcastingProperties', 'preparedLevelBonus'], null);
      }
    },
  };
}
