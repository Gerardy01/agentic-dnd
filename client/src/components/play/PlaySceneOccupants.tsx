// hooks
import { useTranslation } from 'react-i18next';

// constants
import { palette } from '@/constants/theme';

// utils
import { SceneTokenTypeEnum } from '@/utils/enums';

// interfaces
import type { PlayScene, SceneToken } from '@/models/playInterfaces';

interface Props {
  scene: PlayScene;
  onSelectTokens: (tokens: SceneToken[]) => void;
}

export default function PlaySceneOccupants({ scene, onSelectTokens }: Props): React.JSX.Element {
  const { t } = useTranslation();
  const others = scene.tokens.filter((token) => token.type !== SceneTokenTypeEnum.PLAYER);

  const describe = (token: SceneToken): string => {
    if (token.type === SceneTokenTypeEnum.ITEM) return `×${token.detail}`;
    if (!token.detail) return '';

    return t(`campaignPlay.occupants.detail.${token.detail as 'healthy'}`);
  };

  return (
    <div style={styles.card}>
      <div style={styles.heading}>{t('campaignPlay.occupants.here')}</div>
      {others.length === 0 ? (
        <div style={styles.empty}>{t('campaignPlay.occupants.nobody')}</div>
      ) : (
        others.map((token) => (
          <button
            key={`${token.type}-${token.id}`}
            type="button"
            style={styles.row}
            onClick={() => onSelectTokens([token])}
          >
            <span>
              <span style={styles.type}>{t(`campaignPlay.occupants.types.${token.type as 'npc'}`)}</span>
              {token.name}
            </span>
            <span style={styles.detail}>{describe(token)}</span>
          </button>
        ))
      )}

      {scene.nearbyPois.length > 0 && (
        <>
          <div style={{ ...styles.heading, ...styles.nearbyHeading }}>{t('campaignPlay.occupants.nearby')}</div>
          <div style={styles.empty}>{scene.nearbyPois.map((poi) => poi.name).join(' · ')}</div>
        </>
      )}
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  card: {
    padding: '14px 16px',
    borderRadius: '14px',
    background: palette.surface,
    border: `1px solid ${palette.border}`,
    fontSize: '14px',
  },
  heading: {
    fontSize: '11px',
    letterSpacing: '1.5px',
    textTransform: 'uppercase',
    color: palette.bronze,
    marginBottom: '4px',
  },
  nearbyHeading: {
    marginTop: '12px',
  },
  row: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: '8px',
    width: '100%',
    padding: 0,
    border: 'none',
    background: 'none',
    font: 'inherit',
    textAlign: 'left',
    cursor: 'pointer',
    color: palette.ink,
  },
  type: {
    display: 'inline-block',
    minWidth: '64px',
    fontSize: '12px',
    color: palette.inkSubtle,
  },
  detail: {
    color: palette.inkMuted,
  },
  empty: {
    color: palette.inkMuted,
  },
};
