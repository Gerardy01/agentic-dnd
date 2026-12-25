import { Form } from 'antd';
import type { Rule } from 'antd/es/form';
import { useTranslation } from 'react-i18next';

// utils
import { text, type FeatureValues } from '@/utils/workshopMappers';

interface UseResourcesSectionReturn {
  featureOptions: { value: string; label: string }[];
  recoveryValueRules: (index: number, rest: 'short' | 'long') => Rule[];
}

export default function useResourcesSection(): UseResourcesSectionReturn {
  const form = Form.useFormInstance();
  const features: Partial<FeatureValues>[] = Form.useWatch('features', { form, preserve: true }) ?? [];
  const { t } = useTranslation();

  return {
    // Keyed by the feature's form id, so renaming it keeps the link
    featureOptions: features
      .filter((feature) => feature?.uid && text(feature.name))
      .map((feature) => ({ value: feature.uid as string, label: text(feature.name) })),
    recoveryValueRules: (index, rest) => [
      { required: true },
      {
        validator: async (_, value: number | null) => {
          const type = form.getFieldValue(['resources', index, 'resourceRecovery', rest, 'type']);
          if (type === 'percentage' && (value ?? 0) > 100) throw new Error(t('workshop.fields.percentTooHigh'));
        },
      },
    ],
  };
}
