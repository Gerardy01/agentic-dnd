// hooks
import { useTranslation } from 'react-i18next';

// utils
import { SceneTokenTypeEnum } from '@/utils/enums';

// interfaces
import type { PlayCharacter, SceneToken } from '@/models/playInterfaces';

interface Props {
  tokens: SceneToken[];
  character: PlayCharacter;
}

/** Who and what stands on a map tile, shown inside the map tooltip */
export default function PlayTokenDetails({ tokens, character }: Props): React.JSX.Element {
  const { t } = useTranslation();

  const describe = (token: SceneToken): string[] => {
    if (token.type === SceneTokenTypeEnum.PLAYER) {
      return [
        t('campaignPlay.tokenDetails.level', { level: character.level }),
        t('campaignPlay.tokenDetails.vitals', { hp: character.hp, maxHp: character.maxHp, ac: character.ac }),
        character.conditions.map((entry) => entry.label ?? entry.condition).join(', '),
      ];
    }

    if (token.type === SceneTokenTypeEnum.ITEM) {
      return [
        t('campaignPlay.tokenDetails.count', { count: Number(token.detail) }),
        token.container ? t('campaignPlay.tokenDetails.container', { container: token.container }) : '',
      ];
    }

    const detail = token.detail ? t(`campaignPlay.occupants.detail.${token.detail as 'healthy'}`) : '';
    const state =
      token.type === SceneTokenTypeEnum.MONSTER
        ? t('campaignPlay.tokenDetails.condition', { health: detail })
        : detail
          ? t('campaignPlay.tokenDetails.attitude', { attitude: detail })
          : t('campaignPlay.tokenDetails.notMet');

    return [state, token.isUnconscious ? t('campaignPlay.tokenDetails.unconscious') : ''];
  };

  return (
    <>
      {tokens.map((token) => (
        <div key={`${token.type}-${token.id}`} style={styles.entry}>
          <div style={styles.name}>{token.name}</div>
          <div style={styles.traits}>
            {[
              token.type === SceneTokenTypeEnum.PLAYER
                ? t('campaignPlay.tokenDetails.you')
                : t(`campaignPlay.occupants.types.${token.type as 'npc'}`),
              ...token.traits,
            ].join(' · ')}
          </div>
          {describe(token)
            .filter(Boolean)
            .map((line) => (
              <div key={line}>{line}</div>
            ))}
          {(token.appearance ?? token.item?.description) && (
            <div style={styles.appearance}>{token.appearance ?? token.item?.description}</div>
          )}
          {(token.type === SceneTokenTypeEnum.NPC || token.type === SceneTokenTypeEnum.MONSTER) && !token.isUnconscious && (
            <div style={styles.appearance}>{t('campaignPlay.combat.attackHint')}</div>
          )}
        </div>
      ))}
    </>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  entry: {
    marginTop: '8px',
    paddingTop: '8px',
    borderTop: '1px solid rgba(255, 255, 255, 0.14)',
    overflowWrap: 'anywhere',
  },
  name: {
    fontWeight: 700,
    fontSize: '14px',
  },
  traits: {
    fontSize: '12px',
    color: '#b9ae95',
    textTransform: 'capitalize',
    marginBottom: '2px',
  },
  appearance: {
    marginTop: '4px',
    fontStyle: 'italic',
    color: '#d8cfb8',
    display: '-webkit-box',
    WebkitBoxOrient: 'vertical',
    WebkitLineClamp: 3,
    overflow: 'hidden',
  },
};
