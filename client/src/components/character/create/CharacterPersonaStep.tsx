import { Form, Input } from 'antd';
import { useTranslation } from 'react-i18next';

// interfaces
import type { PersonaField, PersonaValues } from '@/hooks/character/useCreateCharacter';

const { TextArea } = Input;

const PERSONA_FIELDS: PersonaField[] = ['appearance', 'personality', 'backstory', 'mannerism'];

const PERSONA_MAX_LENGTH = 5000;

interface Props {
  persona: PersonaValues;
  onChangePersona: (field: PersonaField, value: string) => void;
}

export default function CharacterPersonaStep({ persona, onChangePersona }: Props): React.JSX.Element {
  const { t } = useTranslation();

  return (
    <Form layout="vertical">
      {PERSONA_FIELDS.map((field) => (
        <Form.Item key={field} label={t(`createCharacter.persona.${field}Label`)}>
          <TextArea
            value={persona[field]}
            rows={field === 'backstory' ? 6 : 3}
            maxLength={PERSONA_MAX_LENGTH}
            placeholder={t(`createCharacter.persona.${field}Placeholder`)}
            onChange={(event) => onChangePersona(field, event.target.value)}
          />
        </Form.Item>
      ))}
    </Form>
  );
}
