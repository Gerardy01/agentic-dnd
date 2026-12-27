import { Form } from 'antd';
import type { FormListFieldData, FormListProps } from 'antd/es/form';
import { useTranslation } from 'react-i18next';

// utils
import { nextUid, type FeatureValues } from '@/utils/workshopMappers';

interface UseFeaturesSectionReturn {
  rules: FormListProps['rules'];
  /** The list's rows under the level each one unlocks at */
  groupByLevel: (fields: FormListFieldData[]) => { level: number; fields: FormListFieldData[] }[];
  typeOf: (index: number) => FeatureValues['type'] | undefined;
  isReaction: (index: number) => boolean;
  newFeature: (level: number) => FeatureValues;
  handleTypeChange: (index: number, type: FeatureValues['type']) => void;
  handleActivationChange: (index: number, activation: string) => void;
}

export default function useFeaturesSection(): UseFeaturesSectionReturn {
  const form = Form.useFormInstance();
  const features: Partial<FeatureValues>[] = Form.useWatch('features', { form, preserve: true }) ?? [];
  const { t } = useTranslation();

  const groupByLevel: UseFeaturesSectionReturn['groupByLevel'] = (fields) => {
    const groups = new Map<number, FormListFieldData[]>();
    fields.forEach((field) => {
      const level = features[field.name]?.level ?? 1;
      groups.set(level, [...(groups.get(level) ?? []), field]);
    });
    return [...groups.entries()].sort(([a], [b]) => a - b).map(([level, rows]) => ({ level, fields: rows }));
  };

  return {
    rules: [
      {
        validator: async (_: unknown, list: Partial<FeatureValues>[] | undefined) => {
          if (!list?.some((feature) => feature?.level === 1)) {
            throw new Error(t('workshop.fields.levelOneFeature'));
          }
        },
      },
    ],
    groupByLevel,
    typeOf: (index) => features[index]?.type,
    isReaction: (index) => features[index]?.type === 'active' && features[index]?.activation === 'reaction',
    newFeature: (level) => ({
      uid: nextUid(),
      name: '',
      description: '',
      level,
      type: 'passive',
      activation: 'passive',
      trigger: null,
    }),
    handleTypeChange: (index, type) => {
      form.setFieldValue(['features', index, 'activation'], type === 'passive' ? 'passive' : 'action');
      form.setFieldValue(['features', index, 'trigger'], null);
    },
    handleActivationChange: (index, activation) => {
      if (activation !== 'reaction') form.setFieldValue(['features', index, 'trigger'], null);
    },
  };
}
