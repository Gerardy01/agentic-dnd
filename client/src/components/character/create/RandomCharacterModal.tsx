import { Button, Input, Modal } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';
import useRandomCharacterModal from '@/hooks/character/create/useRandomCharacterModal';

// components
import DiceIcon from '@/components/global/DiceIcon';

// constants
import { palette } from '@/constants/theme';

/** Same limit as the server */
const DESCRIPTION_MAX_LENGTH = 1500;

interface Props {
  isOpen: boolean;
  isRolling: boolean;
  onClose: () => void;
  onRoll: (description: string) => Promise<void>;
}

export default function RandomCharacterModal({ isOpen, isRolling, onClose, onRoll }: Props): React.JSX.Element {
  const { description, handleChangeDescription, handleRoll } = useRandomCharacterModal(onRoll);

  const { t } = useTranslation();

  return (
    <Modal
      open={isOpen}
      title={t('createCharacter.random.modalTitle')}
      onCancel={onClose}
      mask={{ closable: !isRolling }}
      closable={!isRolling}
      footer={[
        <Button key="cancel" disabled={isRolling} onClick={onClose}>
          {t('createCharacter.random.cancel')}
        </Button>,
        <Button key="roll" type="primary" icon={<DiceIcon />} loading={isRolling} onClick={handleRoll}>
          {isRolling ? t('createCharacter.random.rolling') : t('createCharacter.random.roll')}
        </Button>,
      ]}
    >
      <p style={styles.hint}>{t('createCharacter.random.descriptionHint')}</p>
      <Input.TextArea
        value={description}
        onChange={(event) => handleChangeDescription(event.target.value)}
        placeholder={t('createCharacter.random.descriptionPlaceholder')}
        aria-label={t('createCharacter.random.descriptionLabel')}
        autoSize={{ minRows: 4, maxRows: 10 }}
        maxLength={DESCRIPTION_MAX_LENGTH}
        showCount
        disabled={isRolling}
      />
      <p style={styles.warning}>{t('createCharacter.random.replaceWarning')}</p>
    </Modal>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  hint: {
    color: palette.inkMuted,
    marginBottom: '10px',
  },
  warning: {
    marginTop: '18px',
    marginBottom: 0,
    fontSize: '12.5px',
    color: palette.inkSubtle,
  },
};
