import { Button, Popconfirm, Progress, Spin, Tabs, Tag, Tooltip } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';
import useCombatScreen, { ACTION_TABS } from '@/hooks/play/combat/useCombatScreen';

// components
import POIMapCanvas from '@/components/campaign/detail/POIMapCanvas';

// constants
import { palette } from '@/constants/theme';

// utils
import { CombatSideEnum } from '@/utils/enums';

// interfaces
import type { CombatAction, CombatView } from '@/models/combatInterfaces';
import type { PlayScene } from '@/models/playInterfaces';

interface Props {
  campaignId: number;
  combat: CombatView;
  scene: PlayScene;
  onChange: (view: CombatView) => void;
  /** The DM told the aftermath; back to the story */
  onFinished: () => Promise<void>;
}

// The battle map has no legend to update; the callbacks must keep their identity
const ignore = (): void => undefined;

/** The fight, full screen: turn order, the map, what the player can do, and the log. */
export default function CombatScreen({ campaignId, combat, scene, onChange, onFinished }: Props): React.JSX.Element {
  const {
    player,
    activeName,
    tokens,
    marks,
    floaters,
    actionsByCost,
    aimingAction,
    targetsInRange,
    isBusy,
    isResolving,
    isEnemyTurn,
    isOver,
    getCombatantsAt,
    isTileClickable,
    handleClickTile,
    handleChooseAction,
    handleCancelAim,
    handleChooseTarget,
    handleEndTurn,
    handleFlee,
    handleContinue,
  } = useCombatScreen(campaignId, combat, onChange, onFinished);

  const { t } = useTranslation();

  const renderAction = (action: CombatAction): React.JSX.Element => {
    const isAiming = aimingAction?.id === action.id;
    const card = (
      <button
        key={action.id}
        type="button"
        className="combat-action"
        style={{ ...styles.action, ...(isAiming ? styles.actionAiming : {}), ...(action.isAvailable ? {} : styles.actionDisabled) }}
        disabled={!action.isAvailable || !combat.isPlayerTurn || isBusy}
        onClick={() => handleChooseAction(action)}
      >
        <div style={styles.actionHeader}>
          <span style={styles.actionName}>{action.name}</span>
          {action.rangeFeet > 0 && <span style={styles.subtle}>{t('campaignPlay.combat.rangeFeet', { feet: action.rangeFeet })}</span>}
        </div>
        <div style={styles.actionDetail}>{action.detail}</div>
        {action.consumes && <div style={styles.subtle}>{t('campaignPlay.combat.consumes', { what: action.consumes })}</div>}
        {!action.isAvailable && action.unavailableReason && <div style={styles.reason}>{action.unavailableReason}</div>}
      </button>
    );

    return action.description ? (
      <Tooltip key={action.id} title={action.description} placement="left" mouseEnterDelay={0.6}>
        {card}
      </Tooltip>
    ) : (
      card
    );
  };

  return (
    <div className="combat-screen" style={styles.screen}>
      <header className="combat-header" style={styles.header}>
        <div style={styles.title}>
          {t('campaignPlay.combat.title')} · {t('campaignPlay.combat.round', { round: combat.round })}
        </div>
        <div style={styles.order}>
          {combat.combatants.map((combatant) => (
            <div
              key={combatant.key}
              style={{
                ...styles.chip,
                ...(combatant.key === combat.activeKey ? styles.chipActive : {}),
                ...(combatant.status !== 'active' ? styles.chipOut : {}),
              }}
            >
              <div style={styles.chipName}>
                <span style={{ color: combatant.side === CombatSideEnum.PLAYER ? palette.success : palette.crimson }}>●</span>{' '}
                {combatant.name}
              </div>
              {combatant.status === 'active' ? (
                <Progress
                  percent={Math.round((combatant.hp / Math.max(1, combatant.maxHp)) * 100)}
                  showInfo={false}
                  size="small"
                  strokeColor={combatant.side === CombatSideEnum.PLAYER ? palette.success : palette.crimson}
                />
              ) : (
                <Tag>{t(combatant.status === 'down' ? 'campaignPlay.combat.down' : 'campaignPlay.combat.fled')}</Tag>
              )}
              <div className="combat-initiative" style={styles.subtle}>{t('campaignPlay.combat.initiative', { value: combatant.initiative })}</div>
            </div>
          ))}
        </div>
      </header>

      <div className="combat-body">
        <div className="combat-map">
          <POIMapCanvas
            grid={scene.grid}
            tileDisplay={scene.tileDisplay}
            legend={scene.legend}
            highlightSymbol={null}
            showGrid
            title={scene.poiName}
            onHoverSymbol={ignore}
            onPreviewsReady={ignore}
            tokens={tokens}
            marks={marks}
            floaters={floaters}
            isTileClickable={isTileClickable}
            onClickTile={handleClickTile}
            renderHoverDetail={(x, y) =>
              getCombatantsAt(x, y).map((combatant) => (
                <div key={combatant.key}>
                  <strong>{combatant.name}</strong>{' '}
                  {combatant.status === 'active'
                    ? t('campaignPlay.combat.hp', { hp: combatant.hp, maxHp: combatant.maxHp })
                    : t('campaignPlay.combat.down')}
                </div>
              ))
            }
          />
        </div>

        <aside className="combat-side" style={styles.side}>
          {isOver ? (
            <div style={styles.result}>
              <div style={styles.resultTitle}>{t(`campaignPlay.combat.outcome.${combat.outcome ?? 'fled'}`)}</div>
              <p style={styles.text}>{t(`campaignPlay.combat.outcomeText.${combat.outcome ?? 'fled'}`)}</p>
              <Button type="primary" size="large" loading={isResolving} onClick={handleContinue}>
                {t('campaignPlay.combat.continue')}
              </Button>
            </div>
          ) : (
            <>
              <div style={styles.turnLine}>
                {isEnemyTurn ? (
                  <span>
                    <Spin size="small" /> {t('campaignPlay.combat.enemyTurn', { name: activeName ?? '' })}
                  </span>
                ) : (
                  <strong>{t('campaignPlay.combat.yourTurn')}</strong>
                )}
                {player && <span style={styles.subtle}>{t('campaignPlay.combat.hp', { hp: player.hp, maxHp: player.maxHp })}</span>}
              </div>

              {combat.isPlayerTurn && (
                <div style={styles.economy}>
                  <Tag color={combat.turn.actionUsed ? undefined : 'gold'}>{t('campaignPlay.combat.economyAction')}</Tag>
                  <Tag color={combat.turn.bonusActionUsed ? undefined : 'gold'}>{t('campaignPlay.combat.economyBonus')}</Tag>
                  <span style={styles.subtle}>{t('campaignPlay.combat.movement', { feet: combat.turn.movementLeftFeet })}</span>
                </div>
              )}

              {aimingAction ? (
                <div style={styles.aim}>
                  <div style={styles.text}>{t('campaignPlay.combat.aimHint', { name: aimingAction.name })}</div>
                  {targetsInRange.length === 0 && (
                    <div style={styles.reason}>
                      {t('campaignPlay.combat.noTargets', { feet: Math.max(aimingAction.rangeFeet, 5) })}
                    </div>
                  )}
                  <div style={styles.targets}>
                    {targetsInRange.map((target) => (
                      <Button key={target.key} danger disabled={isBusy} onClick={() => handleChooseTarget(target.key)}>
                        {target.name} · {t('campaignPlay.combat.hp', { hp: target.hp, maxHp: target.maxHp })}
                      </Button>
                    ))}
                    <Button onClick={handleCancelAim}>{t('campaignPlay.combat.cancelAim')}</Button>
                  </div>
                </div>
              ) : (
                combat.isPlayerTurn && <div style={styles.subtle}>{t('campaignPlay.combat.moveHint')}</div>
              )}

              <Tabs
                size="small"
                items={ACTION_TABS.map((cost) => ({
                  key: cost,
                  label: `${t(`campaignPlay.combat.tabs.${cost}`)} (${actionsByCost[cost].length})`,
                  children: (
                    <div style={styles.actions}>
                      {actionsByCost[cost].length === 0 ? (
                        <div style={styles.subtle}>{t('campaignPlay.combat.noActions')}</div>
                      ) : (
                        actionsByCost[cost].map(renderAction)
                      )}
                    </div>
                  ),
                }))}
              />

              <div className="combat-turn-buttons" style={styles.turnButtons}>
                <Popconfirm title={t('campaignPlay.combat.fleeConfirm')} onConfirm={handleFlee} disabled={!combat.isPlayerTurn || isBusy}>
                  <Button disabled={!combat.isPlayerTurn || isBusy}>{t('campaignPlay.combat.flee')}</Button>
                </Popconfirm>
                <Button type="primary" disabled={!combat.isPlayerTurn} loading={isBusy && combat.isPlayerTurn} onClick={handleEndTurn}>
                  {t('campaignPlay.combat.endTurn')}
                </Button>
              </div>
            </>
          )}

          <div style={styles.logTitle}>{t('campaignPlay.combat.log')}</div>
          <ol style={styles.log}>
            {[...combat.log].reverse().map((entry, index) => (
              <li key={`${combat.log.length - index}`} style={styles.logEntry}>
                <span style={styles.subtle}>R{entry.round}</span> {entry.text}
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  screen: {
    position: 'fixed',
    inset: 0,
    zIndex: 900,
    background: palette.pageBg,
    display: 'flex',
    flexDirection: 'column',
    padding: '12px 16px',
    gap: '10px',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    minWidth: 0,
  },
  title: {
    fontFamily: 'var(--font-display)',
    fontSize: '20px',
    color: palette.ink,
    whiteSpace: 'nowrap',
  },
  order: {
    display: 'flex',
    gap: '8px',
    overflowX: 'auto',
    paddingBottom: '2px',
  },
  chip: {
    minWidth: '130px',
    padding: '6px 10px',
    borderRadius: '10px',
    border: `1px solid ${palette.border}`,
    background: palette.surface,
  },
  chipActive: {
    border: `1px solid ${palette.bronze}`,
    boxShadow: `0 0 0 2px ${palette.bronze}`,
  },
  chipOut: {
    opacity: 0.5,
  },
  chipName: {
    fontWeight: 600,
    color: palette.ink,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  side: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    minHeight: 0,
  },
  turnLine: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    color: palette.ink,
  },
  economy: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    flexWrap: 'wrap',
  },
  aim: {
    padding: '8px 10px',
    borderRadius: '10px',
    border: `1px solid ${palette.crimson}`,
    background: palette.surface,
  },
  targets: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '6px',
    marginTop: '6px',
  },
  actions: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  action: {
    textAlign: 'left',
    padding: '8px 10px',
    borderRadius: '10px',
    border: `1px solid ${palette.border}`,
    background: palette.surface,
    color: palette.ink,
    cursor: 'pointer',
    font: 'inherit',
  },
  actionAiming: {
    border: `1px solid ${palette.crimson}`,
    boxShadow: `0 0 0 1px ${palette.crimson}`,
  },
  actionDisabled: {
    opacity: 0.55,
    cursor: 'not-allowed',
  },
  actionHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: '8px',
  },
  actionName: {
    fontWeight: 600,
  },
  actionDetail: {
    fontSize: '13px',
    color: palette.inkMuted,
  },
  reason: {
    fontSize: '12.5px',
    color: palette.crimson,
  },
  turnButtons: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '8px',
  },
  result: {
    padding: '16px',
    borderRadius: '12px',
    border: `1px solid ${palette.border}`,
    background: palette.surface,
    textAlign: 'center',
  },
  resultTitle: {
    fontFamily: 'var(--font-display)',
    fontSize: '28px',
    color: palette.ink,
  },
  logTitle: {
    fontSize: '11.5px',
    color: palette.inkSubtle,
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  log: {
    listStyle: 'none',
    margin: 0,
    padding: 0,
    overflowY: 'auto',
    flex: 1,
    minHeight: '120px',
  },
  logEntry: {
    fontSize: '13px',
    color: palette.ink,
    padding: '4px 0',
    borderBottom: `1px solid ${palette.border}`,
  },
  text: {
    margin: '4px 0 10px',
    color: palette.inkMuted,
  },
  subtle: {
    fontSize: '12.5px',
    color: palette.inkSubtle,
  },
};
