import { Form, type FormInstance } from 'antd';

// hooks
import useSubmitForm from '@/hooks/workshop/useSubmitForm';
import type { UnsavedGuard } from '@/hooks/global/useUnsavedGuard';

// interfaces
import type { ErrorResponse } from '@/models/globalInterfaces';

interface UseModuleDrawerReturn {
  form: FormInstance;
  saving: boolean;
  handleFinish: () => Promise<void>;
  handleValuesChange: () => void;
  handleRequestClose: () => void;
}

export default function useModuleDrawer<V>(
  guard: UnsavedGuard,
  onSave: (values: V) => Promise<ErrorResponse | null>,
  onClose: () => void
): UseModuleDrawerReturn {
  const [form] = Form.useForm();
  const { saving, handleFinish } = useSubmitForm(form, onSave);

  return {
    form,
    saving,
    handleFinish,
    handleValuesChange: guard.markDirty,
    handleRequestClose: () => guard.confirmDiscard(onClose),
  };
}
