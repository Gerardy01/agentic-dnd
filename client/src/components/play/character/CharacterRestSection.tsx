import { Alert, Button, InputNumber, Modal } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';
import useCharacterRestSection from '@/hooks/play/character/useCharacterRestSection';

// components
import CharacterSection from '@/components/play/character/CharacterSection';

// constants
import { palette } from '@/constants/theme';

// utils
import { RestTypeEnum, type RestType } from '@/utils/enums';

// interfaces
import type { CharacterResources, RestResult } from '@/models/playInterfaces';

interface Props {
  resources: CharacterResources;
  level: number;
  /** The Dungeon Master is answering: nothing may change */
  isLocked: boolean;
  onRest: (type: RestType, hitDice: number) => Promise<RestResult | null>;
}

/** Hit dice and the two rests. A rest gives back HP, hit dice, spell slots and class resources alike, so it sits with the sheet. */
export default function CharacterRestSection({ resources, level, isLocked, onRest }: Props): React.JSX.Element {
  const {
    pendingRest,
    hitDiceToSpend,
    isResting,
    lastRestType,
    lastRestLines,
    previewLines,
    handleOpenRest,
    handleCloseRest,
    handleChangeHitDice,
    handleConfirmRest,
    handleDismissLastRest,
  } = useCharacterRestSection(resources, level, onRest);

  const { t } = useTranslation();

  return (
    <CharacterSection title={t('campaignPlay.character.resources.restTitle')}>
      <div style={styles.hitDice}>
        <span style={styles.label}>{t('campaignPlay.character.resources.hitDice')}</span>
        <span style={styles.value}>
          {resources.hitDie
            ? t('campaignPlay.character.resources.hitDiceValue', {
                remaining: resources.hitDiceRemaining,
                total: resources.hitDiceTotal,
                die: resources.hitDie,
              })
            : t('campaignPlay.character.none')}
        </span>
      </div>

      <div style={styles.restButtons}>
        <Button disabled={isLocked} onClick={() => handleOpenRest(RestTypeEnum.SHORT)}>
          {t('campaignPlay.character.resources.shortRest')}
        </Button>
        <Button type="primary" disabled={isLocked} onClick={() => handleOpenRest(RestTypeEnum.LONG)}>
          {t('campaignPlay.character.resources.longRest')}
        </Button>
      </div>
      {isLocked && <div style={styles.subtle}>{t('campaignPlay.character.resources.locked')}</div>}

      {lastRestType && (
        <Alert
          style={styles.result}
          type="success"
          showIcon
          closable
          onClose={handleDismissLastRest}
          title={t(
            lastRestType === RestTypeEnum.LONG
              ? 'campaignPlay.character.resources.longRestDone'
              : 'campaignPlay.character.resources.shortRestDone'
          )}
          description={
            <ul style={styles.list}>
              {lastRestLines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          }
        />
      )}

      <Modal
        open={pendingRest !== null}
        title={t(
          pendingRest === RestTypeEnum.LONG
            ? 'campaignPlay.character.resources.longRestTitle'
            : 'campaignPlay.character.resources.shortRestTitle'
        )}
        okText={t('campaignPlay.character.resources.rest')}
        cancelText={t('global.cancel')}
        confirmLoading={isResting}
        onOk={handleConfirmRest}
        onCancel={handleCloseRest}
        mask={{ closable: !isResting }}
      >
        <p style={styles.text}>
          {t(
            pendingRest === RestTypeEnum.LONG
              ? 'campaignPlay.character.resources.longRestText'
              : 'campaignPlay.character.resources.shortRestText'
          )}
        </p>

        {pendingRest === RestTypeEnum.SHORT && resources.hitDie && (
          <div style={styles.hitDiceInput}>
            <span>{t('campaignPlay.character.resources.spendHitDice', { die: resources.hitDie })}</span>
            <InputNumber
              min={0}
              max={resources.hitDiceRemaining}
              value={hitDiceToSpend}
              disabled={resources.hitDiceRemaining === 0}
              onChange={handleChangeHitDice}
            />
            <span style={styles.subtle}>
              {t('campaignPlay.character.resources.hitDiceLeft', { count: resources.hitDiceRemaining })}
            </span>
          </div>
        )}

        <div style={styles.label}>{t('campaignPlay.character.resources.restores')}</div>
        {previewLines.length === 0 ? (
          <div style={styles.subtle}>{t('campaignPlay.character.resources.restoresNothing')}</div>
        ) : (
          <ul style={styles.list}>
            {previewLines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        )}
      </Modal>
    </CharacterSection>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  hitDice: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: '10px',
  },
  restButtons: {
    display: 'flex',
    gap: '8px',
    marginBottom: '8px',
  },
  result: {
    marginTop: '10px',
  },
  list: {
    margin: '4px 0 0',
    paddingLeft: '18px',
  },
  hitDiceInput: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    margin: '8px 0 14px',
  },
  value: {
    fontFamily: 'var(--font-display)',
    fontSize: '17px',
    color: palette.ink,
  },
  label: {
    fontSize: '11.5px',
    color: palette.inkSubtle,
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  text: {
    margin: '4px 0',
    fontSize: '13.5px',
    color: palette.inkMuted,
    whiteSpace: 'pre-wrap',
  },
  subtle: {
    color: palette.inkSubtle,
    fontSize: '13px',
  },
};
