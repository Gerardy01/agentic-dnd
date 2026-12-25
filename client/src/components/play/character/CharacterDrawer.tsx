import { Drawer, Spin, Tabs } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';
import useCharacterDrawer from '@/hooks/play/character/useCharacterDrawer';

// components
import CharacterInventoryTab from '@/components/play/character/CharacterInventoryTab';
import CharacterProgressionTab from '@/components/play/character/CharacterProgressionTab';
import CharacterResourcesTab from '@/components/play/character/CharacterResourcesTab';
import CharacterSheetTab from '@/components/play/character/CharacterSheetTab';
import CharacterSpellbookTab from '@/components/play/character/CharacterSpellbookTab';

// interfaces
import type { PlayerAction } from '@/models/playInterfaces';

interface Props {
  campaignId: number;
  isOpen: boolean;
  /** A turn is running: nothing may change until the DM answers */
  isLocked: boolean;
  currencyName: string;
  onClose: () => void;
  onChanged: (action: PlayerAction) => void;
}

export default function CharacterDrawer({
  campaignId,
  isOpen,
  isLocked,
  currencyName,
  onClose,
  onChanged,
}: Props): React.JSX.Element {
  const { panel, busyKey, slotRows, bagItems, handleEquip, handleUnequip, handleTogglePrepared, handleRest } =
    useCharacterDrawer(campaignId, isOpen, onChanged);

  const { t } = useTranslation();

  return (
    <Drawer
      open={isOpen}
      onClose={onClose}
      title={panel?.sheet.name ?? t('campaignPlay.character.title')}
      size="min(600px, 100vw)"
    >
      {!panel ? (
        <div style={styles.loading}>
          <Spin />
        </div>
      ) : (
        <Tabs
          items={[
            {
              key: 'sheet',
              label: t('campaignPlay.character.tabs.sheet'),
              children: (
                <CharacterSheetTab
                  sheet={panel.sheet}
                  resources={panel.resources}
                  currencyName={currencyName}
                  isLocked={isLocked || busyKey !== null}
                  onRest={handleRest}
                />
              ),
            },
            {
              key: 'inventory',
              label: t('campaignPlay.character.tabs.inventory'),
              children: (
                <CharacterInventoryTab
                  currencyName={currencyName}
                  slotRows={slotRows}
                  bagItems={bagItems}
                  busyKey={busyKey}
                  isLocked={isLocked}
                  onEquip={handleEquip}
                  onUnequip={handleUnequip}
                />
              ),
            },
            {
              key: 'progression',
              label: t('campaignPlay.character.tabs.progression'),
              children: <CharacterProgressionTab progression={panel.progression} />,
            },
            // A class without resources has nothing to show here
            ...(panel.resources.entries.length > 0
              ? [
                  {
                    key: 'resources',
                    label: t('campaignPlay.character.tabs.resources'),
                    children: <CharacterResourcesTab entries={panel.resources.entries} />,
                  },
                ]
              : []),
            {
              key: 'spellbook',
              label: t('campaignPlay.character.tabs.spellbook'),
              children: (
                <CharacterSpellbookTab
                  spellbook={panel.spellbook}
                  busyKey={busyKey}
                  isLocked={isLocked}
                  onTogglePrepared={handleTogglePrepared}
                />
              ),
            },
          ]}
        />
      )}
    </Drawer>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  loading: {
    display: 'flex',
    justifyContent: 'center',
    padding: '48px 0',
  },
};
