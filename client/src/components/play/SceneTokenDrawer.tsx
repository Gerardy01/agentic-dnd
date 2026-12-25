import { Button, Drawer, Tag } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';

// components
import CharacterSection from '@/components/play/character/CharacterSection';
import ItemFacts from '@/components/play/character/ItemFacts';
import ItemStatLine from '@/components/play/character/ItemStatLine';

// constants
import { palette } from '@/constants/theme';

// utils
import { SceneTokenTypeEnum } from '@/utils/enums';

// interfaces
import type { SceneToken } from '@/models/playInterfaces';

interface Props {
  isOpen: boolean;
  /** Empty once what was selected has left the scene */
  tokens: SceneToken[];
  currencyName: string;
  /** A turn or another fight is running: no new fight can start */
  isLocked: boolean;
  isStartingCombat: boolean;
  onClose: () => void;
  onAttack: (token: SceneToken) => void;
}

interface TokenProfileProps {
  token: SceneToken;
  currencyName: string;
  isLocked: boolean;
  isStartingCombat: boolean;
  onAttack: (token: SceneToken) => void;
  /** The drawer title already names a single token */
  showName: boolean;
}

function TextSection({ title, text }: { title: string; text: string | null | undefined }): React.JSX.Element | null {
  if (!text) return null;

  return (
    <CharacterSection title={title}>
      <p style={styles.text}>{text}</p>
    </CharacterSection>
  );
}

function TokenProfile({ token, currencyName, showName, isLocked, isStartingCombat, onAttack }: TokenProfileProps): React.JSX.Element {
  const { t } = useTranslation();
  const { item, npc } = token;

  const health = token.detail ? t(`campaignPlay.occupants.detail.${token.detail as 'healthy'}`) : '';
  const state =
    token.type === SceneTokenTypeEnum.MONSTER
      ? t('campaignPlay.tokenDetails.condition', { health })
      : health
        ? t('campaignPlay.tokenDetails.attitude', { attitude: health })
        : t('campaignPlay.tokenDetails.notMet');

  return (
    <div style={styles.profile}>
      {showName && <h2 style={styles.name}>{token.name}</h2>}
      <div style={styles.tags}>
        <Tag>{t(`campaignPlay.occupants.types.${token.type as 'npc'}`)}</Tag>
        {token.traits.map((trait) => (
          <Tag key={trait} style={styles.trait}>
            {trait.replaceAll('_', ' ')}
          </Tag>
        ))}
        {token.isUnconscious && <Tag color="red">{t('campaignPlay.tokenDetails.unconscious')}</Tag>}
      </div>

      {(token.type === SceneTokenTypeEnum.NPC || token.type === SceneTokenTypeEnum.MONSTER) && !token.isUnconscious && (
        <Button danger disabled={isLocked} loading={isStartingCombat} onClick={() => onAttack(token)} style={styles.attack}>
          {t('campaignPlay.combat.attack')}
        </Button>
      )}

      {token.type === SceneTokenTypeEnum.NPC && (
        <CharacterSection title={t('campaignPlay.tokenPanel.relationship')}>
          <div style={styles.text}>{state}</div>
          {npc && npc.tags.length > 0 && (
            <div style={styles.tags}>
              {npc.tags.map((tag) => (
                <Tag key={tag} color="gold">
                  {tag}
                </Tag>
              ))}
            </div>
          )}
        </CharacterSection>
      )}
      {token.type === SceneTokenTypeEnum.MONSTER && <div style={styles.state}>{state}</div>}

      <TextSection title={t('campaignPlay.tokenPanel.appearance')} text={token.appearance} />
      <TextSection title={t('campaignPlay.tokenPanel.mannerism')} text={npc?.mannerism} />
      <TextSection title={t('campaignPlay.tokenPanel.description')} text={item?.description} />

      {item && (item.weaponProperties || item.armorProperties || item.flatBonus?.length || item.overrideBonus?.length) ? (
        <CharacterSection title={t('campaignPlay.tokenPanel.properties')}>
          <ItemStatLine
            weaponProperties={item.weaponProperties}
            armorProperties={item.armorProperties}
            flatBonus={item.flatBonus}
            overrideBonus={item.overrideBonus}
          />
        </CharacterSection>
      ) : null}

      {item && (
        <CharacterSection title={t('campaignPlay.tokenPanel.details')}>
          <ItemFacts
            quantity={Number(token.detail)}
            category={item.category}
            equipSlot={item.equipSlot}
            weight={item.weight}
            cost={item.cost}
            currencyName={currencyName}
            container={token.container}
          />
        </CharacterSection>
      )}
    </div>
  );
}

/** What the character can tell about the people, creatures and items picked on the map. */
export default function SceneTokenDrawer({
  isOpen,
  tokens,
  currencyName,
  isLocked,
  isStartingCombat,
  onClose,
  onAttack,
}: Props): React.JSX.Element {
  const { t } = useTranslation();

  return (
    <Drawer
      open={isOpen}
      onClose={onClose}
      title={tokens.length === 1 ? tokens[0].name : t('campaignPlay.tokenPanel.title')}
      size="min(600px, 100vw)"
    >
      {tokens.length === 0 && <div style={styles.state}>{t('campaignPlay.tokenPanel.gone')}</div>}
      {tokens.map((token) => (
        <TokenProfile
          key={`${token.type}-${token.id}`}
          token={token}
          currencyName={currencyName}
          showName={tokens.length > 1}
          isLocked={isLocked}
          isStartingCombat={isStartingCombat}
          onAttack={onAttack}
        />
      ))}
    </Drawer>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  profile: {
    marginBottom: '28px',
    overflowWrap: 'anywhere',
  },
  name: {
    fontFamily: 'var(--font-display)',
    fontSize: '22px',
    color: palette.ink,
    margin: '0 0 8px',
  },
  tags: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '6px',
    marginBottom: '16px',
  },
  trait: {
    textTransform: 'capitalize',
  },
  attack: {
    marginBottom: '16px',
  },
  state: {
    color: palette.inkMuted,
    marginBottom: '16px',
  },
  text: {
    margin: '0 0 8px',
    color: palette.ink,
    whiteSpace: 'pre-wrap',
  },
};
