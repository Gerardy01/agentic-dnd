import { Form } from 'antd';

// utils
import { DEFAULT_DICE, formatDice } from '@/utils/dice';

interface UseSpellFormReturn {
  hasAttack: boolean;
  hasSave: boolean;
  heals: boolean;
  isReaction: boolean;
  handleAttackToggle: (on: boolean) => void;
  handleSaveToggle: (on: boolean) => void;
  handleHealToggle: (on: boolean) => void;
  handleCastingTimeChange: (castingTime: string) => void;
}

export default function useSpellForm(): UseSpellFormReturn {
  const form = Form.useFormInstance();
  const hasAttack = Form.useWatch('hasAttack', { form, preserve: true }) ?? false;
  const hasSave = Form.useWatch('hasSave', { form, preserve: true }) ?? false;
  const heals = Form.useWatch('heals', { form, preserve: true }) ?? false;
  const castingTime = Form.useWatch(['combat', 'castingTime'], { form, preserve: true });

  return {
    hasAttack,
    hasSave,
    heals,
    isReaction: castingTime === 'reaction',
    handleAttackToggle: (on) =>
      form.setFieldValue('attackProperties', on ? { requiresRangedAttackRoll: true, damages: [] } : null),
    handleSaveToggle: (on) =>
      form.setFieldValue(
        'spellSaveProperties',
        on
          ? { savingThrowStat: 'dex', onSuccessDamagePercentage: 50, onFailDamagePercentage: 100, damages: [] }
          : null
      ),
    handleHealToggle: (on) => form.setFieldValue(['combat', 'healing'], on ? formatDice(DEFAULT_DICE) : null),
    handleCastingTimeChange: (next) => {
      if (next !== 'reaction') form.setFieldValue(['combat', 'reactionTrigger'], null);
    },
  };
}
