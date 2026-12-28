import { Fragment } from 'react';
import { Empty, Form, Input, Popover, Select, Tag } from 'antd';
import { CrownOutlined, ToolOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';

// hooks
import useIsMobile from '@/hooks/global/useIsMobile';

// constants
import { ALIGNMENTS } from '@/constants/dndRules';
import { palette } from '@/constants/theme';

// interfaces
import type { ClassDataReturn } from '@/models/classInterfaces';
import type { RaceDataReturn } from '@/models/raceInterfaces';

interface Props {
  name: string;
  alignment: string | null;
  races: RaceDataReturn[];
  classes: ClassDataReturn[];
  selectedRaceId: number | null;
  selectedClassId: number | null;
  onChangeName: (value: string) => void;
  onChangeAlignment: (value: string | null) => void;
  onSelectRace: (raceId: number) => void;
  onSelectClass: (classId: number) => void;
}

const POPOVER_WIDTH = 360;

function RaceDetail({ race }: { race: RaceDataReturn }): React.JSX.Element {
  const { t } = useTranslation();

  return (
    <div style={styles.detail}>
      <div style={styles.detailTitle}>{race.name}</div>
      <p style={styles.detailText}>{race.description ?? t('createCharacter.origin.noDetails')}</p>
      <div style={styles.detailLine}>
        <span style={styles.detailLabel}>{t('createCharacter.origin.speedLabel')}</span> {race.speed} ft
      </div>
      {race.languages.length > 0 && (
        <div style={styles.detailLine}>
          <span style={styles.detailLabel}>{t('createCharacter.origin.languagesLabel')}</span>{' '}
          {race.languages.join(', ')}
        </div>
      )}
      {race.traits.length > 0 && (
        <>
          <div style={styles.detailLabel}>{t('createCharacter.origin.traitsLabel')}</div>
          {race.traits.map((trait) => (
            <div key={trait.name} style={styles.detailItem}>
              <strong>{trait.name}</strong>: {trait.description}
            </div>
          ))}
        </>
      )}
    </div>
  );
}

function ClassDetail({ cls }: { cls: ClassDataReturn }): React.JSX.Element {
  const { t } = useTranslation();

  const levelOneFeatures = cls.features.filter((feature) => feature.level <= 1);
  const startingResources = cls.resources.filter((resource) =>
    resource.maxPerLevel.some((entry) => entry.level <= 1 && entry.value > 0)
  );

  return (
    <div style={styles.detail}>
      <div style={styles.detailTitle}>{cls.name}</div>
      <p style={styles.detailText}>{cls.description ?? t('createCharacter.origin.noDetails')}</p>
      <div style={styles.detailLine}>{t('createCharacter.origin.hitDie', { die: cls.hitDie })}</div>
      {cls.savingThrows.length > 0 && (
        <div style={styles.detailLine}>
          <span style={styles.detailLabel}>{t('createCharacter.origin.savingThrowsLabel')}</span>{' '}
          {cls.savingThrows.map((ability) => t(`createCharacter.abilities.${ability}`)).join(', ')}
        </div>
      )}
      {cls.spellcastingProperties && (
        <div style={styles.detailLine}>
          <span style={styles.detailLabel}>{t('createCharacter.origin.spellcastingLabel')}</span>{' '}
          {t('createCharacter.origin.spellcastingValue', {
            ability: t(`createCharacter.abilitiesShort.${cls.spellcastingProperties.spellcastingAbility}`),
            type: cls.spellcastingProperties.spellcastingType,
          })}
        </div>
      )}
      {levelOneFeatures.length > 0 && (
        <>
          <div style={styles.detailLabel}>{t('createCharacter.origin.featuresLabel')}</div>
          {levelOneFeatures.map((feature) => (
            <div key={feature.name} style={styles.detailItem}>
              <strong>{feature.name}</strong>: {feature.description}
            </div>
          ))}
        </>
      )}
      {startingResources.length > 0 && (
        <div style={styles.detailLine}>
          <span style={styles.detailLabel}>{t('createCharacter.origin.resourcesLabel')}</span>{' '}
          {startingResources.map((resource) => resource.name).join(', ')}
        </div>
      )}
    </div>
  );
}

export default function CharacterOriginStep({
  name,
  alignment,
  races,
  classes,
  selectedRaceId,
  selectedClassId,
  onChangeName,
  onChangeAlignment,
  onSelectRace,
  onSelectClass,
}: Props): React.JSX.Element {
  const { t } = useTranslation();
  const isMobile = useIsMobile();

  return (
    <div>
      <Form layout="vertical" requiredMark>
        <div className="forge-name-row">
          <Form.Item label={t('createCharacter.origin.nameLabel')} required>
            <Input
              value={name}
              maxLength={255}
              placeholder={t('createCharacter.origin.namePlaceholder')}
              onChange={(event) => onChangeName(event.target.value)}
            />
          </Form.Item>
          <Form.Item label={t('createCharacter.origin.alignmentLabel')} required>
            <Select
              value={alignment}
              placeholder={t('createCharacter.origin.alignmentPlaceholder')}
              onChange={(value: string) => onChangeAlignment(value)}
              options={ALIGNMENTS.map((option) => ({
                value: option.value,
                label: t(`createCharacter.alignments.${option.key}`),
              }))}
            />
          </Form.Item>
        </div>
      </Form>

      <p style={styles.hint}>{t(isMobile ? 'createCharacter.origin.tapHint' : 'createCharacter.origin.hoverHint')}</p>

      <div className="origin-lists">
        <section>
          <h3 style={styles.sectionTitle}>
            <CrownOutlined /> {t('createCharacter.origin.raceTitle')}
          </h3>
          {races.length === 0 ? (
            <Empty description={t('createCharacter.origin.noRaces')} />
          ) : (
            <div className="choice-list">
              {races.map((race) => (
                <Fragment key={race.id}>
                  <Popover
                    // Touch has no hover: the phone view opens the details under the chosen row instead
                    open={isMobile ? false : undefined}
                    placement="right"
                    mouseEnterDelay={0.15}
                    styles={{ container: { width: POPOVER_WIDTH, maxWidth: '90vw' } }}
                    content={<RaceDetail race={race} />}
                  >
                    <button
                      type="button"
                      className={`choice-row${race.id === selectedRaceId ? ' is-selected' : ''}`}
                      onClick={() => onSelectRace(race.id)}
                    >
                      <span style={styles.rowName}>{race.name}</span>
                      <span style={styles.rowMeta}>{race.speed} ft</span>
                    </button>
                  </Popover>
                  {isMobile && race.id === selectedRaceId && (
                    <div style={styles.inlineDetail}>
                      <RaceDetail race={race} />
                    </div>
                  )}
                </Fragment>
              ))}
            </div>
          )}
        </section>

        <section>
          <h3 style={styles.sectionTitle}>
            <ToolOutlined /> {t('createCharacter.origin.classTitle')}
          </h3>
          {classes.length === 0 ? (
            <Empty description={t('createCharacter.origin.noClasses')} />
          ) : (
            <div className="choice-list">
              {classes.map((cls) => (
                <Fragment key={cls.id}>
                  <Popover
                    // Touch has no hover: the phone view opens the details under the chosen row instead
                    open={isMobile ? false : undefined}
                    placement="left"
                    mouseEnterDelay={0.15}
                    styles={{ container: { width: POPOVER_WIDTH, maxWidth: '90vw' } }}
                    content={<ClassDetail cls={cls} />}
                  >
                    <button
                      type="button"
                      className={`choice-row${cls.id === selectedClassId ? ' is-selected' : ''}`}
                      onClick={() => onSelectClass(cls.id)}
                    >
                      <span style={styles.rowName}>{cls.name}</span>
                      <span>
                        <Tag style={styles.rowTag}>{t('createCharacter.origin.hitDie', { die: cls.hitDie })}</Tag>
                        {cls.spellcastingProperties && (
                          <Tag color="purple" style={styles.rowTag}>
                            {t('createCharacter.origin.spellcaster')}
                          </Tag>
                        )}
                      </span>
                    </button>
                  </Popover>
                  {isMobile && cls.id === selectedClassId && (
                    <div style={styles.inlineDetail}>
                      <ClassDetail cls={cls} />
                    </div>
                  )}
                </Fragment>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  hint: {
    color: palette.inkSubtle,
    fontSize: '14px',
    margin: '4px 0 0',
  },
  sectionTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontFamily: 'var(--font-heading)',
    fontSize: '22px',
    color: palette.ink,
    margin: '16px 0 12px',
  },
  rowName: {
    fontFamily: 'var(--font-heading)',
    fontSize: '18px',
    fontWeight: 700,
  },
  rowMeta: {
    color: palette.bronze,
    fontSize: '13px',
  },
  rowTag: {
    marginInlineEnd: 0,
    marginInlineStart: '4px',
  },
  inlineDetail: {
    padding: '4px 14px 10px',
    borderLeft: `3px solid ${palette.crimson}`,
  },
  detail: {
    maxHeight: '60vh',
    overflowY: 'auto',
  },
  detailTitle: {
    fontFamily: 'var(--font-heading)',
    fontSize: '20px',
    fontWeight: 700,
    color: palette.ink,
    marginBottom: '4px',
  },
  detailText: {
    color: palette.inkMuted,
    margin: '0 0 8px',
  },
  detailLine: {
    marginBottom: '6px',
    fontSize: '14px',
  },
  detailLabel: {
    fontWeight: 700,
    color: palette.bronze,
    fontSize: '13px',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  detailItem: {
    fontSize: '13.5px',
    color: palette.inkMuted,
    margin: '4px 0',
  },
};
