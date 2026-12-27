import { Form } from 'antd';
import type { Rule } from 'antd/es/form';
import { useTranslation } from 'react-i18next';

// utils
import { text } from '@/utils/workshopMappers';

interface UseLoreFieldReturn {
  titleRules: Rule[];
  contentRules: Rule[];
}

export default function useLoreField(): UseLoreFieldReturn {
  const form = Form.useFormInstance();
  const { t } = useTranslation();

  // The server takes lore with a title and a content, or none
  const needs = (other: 'title' | 'content'): Rule[] => [
    {
      validator: async (_, value: string | undefined) => {
        if (!text(value) && text(form.getFieldValue(['lore', other]))) throw new Error(t('workshop.fields.loreBoth'));
      },
    },
  ];

  return { titleRules: needs('content'), contentRules: needs('title') };
}
