import type { FormInstance } from 'antd';
import type { ErrorResponse } from '@/models/globalInterfaces';

type NamePath = (string | number)[];

/** "weaponProperties.damage" -> ['weaponProperties', 'damage'] */
const toNamePath = (field: string): NamePath =>
  field.split(/[.[\]]+/).filter(Boolean).map((part) => (/^\d+$/.test(part) ? Number(part) : part));

export const errorMessageOf = (error: ErrorResponse, fallback: string): string =>
  error.response?.data?.userMessage && error.response.data.userMessage !== '500'
    ? error.response.data.userMessage
    : error.response?.data?.message || fallback;

/**
 * Puts a 400's schemaErrors on the matching form fields.
 * Returns the messages that belong to no field on this form.
 */
export function applySchemaErrors(form: FormInstance, error: ErrorResponse): string[] {
  const schemaErrors = error.response?.data?.schemaErrors ?? [];
  const unmatched: string[] = [];
  // Every mounted field by name. getFieldInstance would miss our own inputs, which forward no ref.
  const fieldNames = new Set(form.getFieldsError().map((field) => JSON.stringify(field.name)));

  schemaErrors.forEach(({ field, message }) => {
    let name = toNamePath(field);
    // An error on a part of a list value (damages.0) is shown on the closest field that exists
    while (name.length > 0 && !fieldNames.has(JSON.stringify(name))) name = name.slice(0, -1);

    if (name.length === 0) {
      unmatched.push(`${field}: ${message}`);
      return;
    }
    form.setFields([{ name, errors: [message] }]);
  });

  const firstField = schemaErrors[0] && toNamePath(schemaErrors[0].field);
  if (firstField) form.scrollToField(firstField, { block: 'center' });

  return unmatched;
}
