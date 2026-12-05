import { Button, Modal, Tag } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';
import useItemGrantModal from '@/hooks/play/useItemGrantModal';

// constants
import { palette } from '@/constants/theme';

// interfaces
import type { ItemGrant } from '@/models/playInterfaces';

interface Props {
  grant: ItemGrant | null;
  isAnswering: boolean;
  onAnswer: (grant: ItemGrant, isAccepted: boolean) => Promise<void>;
  onDismiss: (grantId: number) => void;
}

export default function ItemGrantModal({ grant, isAnswering, onAnswer, onDismiss }: Props): React.JSX.Element {
  const { handleAccept, handleDecline, handleLater } = useItemGrantModal(grant, onAnswer, onDismiss);

  const { t } = useTranslation();

  return (
    <Modal
      open={grant !== null}
      title={grant?.cost ? t('campaignPlay.offer.saleTitle') : t('campaignPlay.offer.itemTitle')}
      onCancel={handleLater}
      destroyOnHidden
      footer={[
        <Button key="decline" disabled={isAnswering} onClick={handleDecline}>
          {t('campaignPlay.offer.decline')}
        </Button>,
        <Button key="accept" type="primary" loading={isAnswering} onClick={handleAccept}>
          {grant?.cost ? t('campaignPlay.offer.buy') : t('campaignPlay.offer.accept')}
        </Button>,
      ]}
    >
      {grant?.items.map((item) => (
        <div key={item.itemId} style={styles.row}>
          <span>
            {item.name} ×{item.count}
          </span>
          {item.rarity && <Tag>{item.rarity.replace('_', ' ')}</Tag>}
        </div>
      ))}
      {Boolean(grant?.cost) && (
        <div style={styles.cost}>
          {t('campaignPlay.offer.price', { cost: grant?.cost, currency: grant?.currencyName })}
        </div>
      )}
    </Modal>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  row: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '6px 0',
    borderBottom: `1px solid ${palette.border}`,
  },
  cost: {
    marginTop: '12px',
    fontWeight: 700,
    color: palette.bronze,
  },
};
