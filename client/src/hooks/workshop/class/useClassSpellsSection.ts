import { Form } from 'antd';

export default function useClassSpellsSection(): { canCast: boolean } {
  const form = Form.useFormInstance();
  return { canCast: Form.useWatch('canCast', { form, preserve: true }) ?? false };
}
