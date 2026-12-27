// hooks
import { useTranslation } from 'react-i18next';

// constants
import { palette } from '@/constants/theme';

// utils
import { formatModifier } from '@/utils/characterRules';

// interfaces
import type { ArmorProperties, StatBonus, WeaponProperties } from '@/models/itemInterfaces';

interface Props {
  weaponProperties: WeaponProperties | null;
  armorProperties: ArmorProperties | null;
  flatBonus: StatBonus[] | null;
  overrideBonus: StatBonus[] | null;
}

/** An item's damage, armor and bonuses on one line; nothing for a plain item. */
export default function ItemStatLine({
  weaponProperties,
  armorProperties,
  flatBonus,
  overrideBonus,
}: Props): React.JSX.Element | null {
  const { t } = useTranslation();

  const statName = (key: string): string => t(`campaignPlay.character.statKeys.${key}`, { defaultValue: key.toUpperCase() });
  const details = [
    weaponProperties?.damage,
    ...(weaponProperties?.properties ?? []),
    armorProperties && t('campaignPlay.character.inventory.armorAc', { ac: armorProperties.ac }),
    armorProperties?.strRequirements
      ? t('campaignPlay.character.inventory.strRequirement', { value: armorProperties.strRequirements })
      : null,
    armorProperties?.stealthDisadvantage && t('campaignPlay.character.inventory.stealth'),
    ...(flatBonus ?? []).map((bonus) => `${statName(bonus.modifier)} ${formatModifier(bonus.value)}`),
    ...(overrideBonus ?? []).map((bonus) => `${statName(bonus.modifier)} = ${bonus.value}`),
  ].filter(Boolean);

  if (details.length === 0) return null;

  return <div style={styles.details}>{details.join(' · ')}</div>;
}

const styles: { [key: string]: React.CSSProperties } = {
  details: {
    fontSize: '12.5px',
    color: palette.inkMuted,
  },
};
