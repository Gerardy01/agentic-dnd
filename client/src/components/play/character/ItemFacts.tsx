// hooks
import { useTranslation } from 'react-i18next';

// constants
import { palette } from '@/constants/theme';

interface Props {
  quantity: number;
  category: string | null;
  equipSlot: string | null;
  weight: number;
  cost: number;
  currencyName: string;
  /** What an item lying in the world is in */
  container?: string | null;
}

interface Fact {
  label: string;
  value: string;
  /** Stored as a slug, so it needs capitals; names and free text do not */
  isSlug?: boolean;
}

/** An item's plain facts as label and value rows; the empty ones are left out. */
export default function ItemFacts({
  quantity,
  category,
  equipSlot,
  weight,
  cost,
  currencyName,
  container,
}: Props): React.JSX.Element {
  const { t } = useTranslation();

  const facts: Fact[] = [
    { label: t('campaignPlay.tokenPanel.quantity'), value: String(quantity) },
    { label: t('campaignPlay.tokenPanel.category'), value: category?.replaceAll('_', ' ') ?? '', isSlug: true },
    {
      label: t('campaignPlay.tokenPanel.slot'),
      value: equipSlot ? t(`campaignPlay.tokenPanel.slots.${equipSlot as 'hand'}`, { defaultValue: equipSlot }) : '',
    },
    { label: t('campaignPlay.tokenPanel.weight'), value: weight > 0 ? String(weight) : '' },
    { label: t('campaignPlay.tokenPanel.value'), value: cost > 0 ? `${cost} ${currencyName}` : '' },
    { label: t('campaignPlay.tokenPanel.container'), value: container ?? '' },
  ].filter((fact) => fact.value);

  return (
    <div>
      {facts.map((fact) => (
        <div key={fact.label} style={styles.fact}>
          <span style={styles.label}>{fact.label}</span>
          <span style={fact.isSlug ? { ...styles.value, textTransform: 'capitalize' } : styles.value}>{fact.value}</span>
        </div>
      ))}
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  fact: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: '12px',
    padding: '6px 0',
    borderBottom: `1px solid ${palette.border}`,
  },
  label: {
    color: palette.inkSubtle,
  },
  value: {
    color: palette.ink,
    textAlign: 'right',
  },
};
