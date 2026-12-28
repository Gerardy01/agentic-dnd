import { useEffect } from 'react';
import { Button, Tooltip } from 'antd';
import { ArrowLeftOutlined, ArrowRightOutlined, FireOutlined, UserAddOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import useIsMobile from '@/hooks/global/useIsMobile';
import useCreateCharacter, { CreateCharacterStepEnum } from '@/hooks/character/useCreateCharacter';

// components
import PageLoading from '@/components/global/PageLoading';
import DiceIcon from '@/components/global/DiceIcon';
import StepProgress from '@/components/global/StepProgress';
import CharacterOriginStep from '@/components/character/create/CharacterOriginStep';
import CharacterAbilityStep from '@/components/character/create/CharacterAbilityStep';
import CharacterSkillStep from '@/components/character/create/CharacterSkillStep';
import CharacterSpellStep from '@/components/character/create/CharacterSpellStep';
import CharacterPersonaStep from '@/components/character/create/CharacterPersonaStep';
import CharacterReviewStep from '@/components/character/create/CharacterReviewStep';
import CharacterSummaryPanel from '@/components/character/create/CharacterSummaryPanel';
import RandomCharacterModal from '@/components/character/create/RandomCharacterModal';

// constants
import { palette } from '@/constants/theme';

export default function CreateCharacter(): React.JSX.Element {
  const {
    pageLoad,
    submitLoad,
    generateLoad,
    races,
    classes,
    steps,
    currentStep,
    currentStepIndex,
    isLastStep,
    canProceed,
    name,
    alignment,
    selectedRace,
    selectedClass,
    baseStats,
    finalStats,
    pointsRemaining,
    bonusMajor,
    bonusMinor,
    skillProficiencies,
    spellIds,
    persona,
    alignmentKey,
    chosenSpells,
    maxHp,
    armorClass,
    raceTraits,
    classFeatures,
    startingResources,
    spellcasting,
    canIncreaseStat,
    canDecreaseStat,
    handleChangeName,
    handleChangeAlignment,
    handleSelectRace,
    handleSelectClass,
    handleIncreaseStat,
    handleDecreaseStat,
    handleChangeBonusMajor,
    handleChangeBonusMinor,
    handleToggleSkill,
    handleToggleSpell,
    handleChangePersona,
    handleNextStep,
    handlePreviousStep,
    handleGoToStep,
    handleSubmit,
    isRandomOpen,
    handleOpenRandom,
    handleCloseRandom,
    handleGenerateRandom,
    handleBackToCampaign,
  } = useCreateCharacter();

  const { t } = useTranslation();
  const isMobile = useIsMobile();

  // Continue stays in reach on a phone, so the page may be scrolled far down when the step changes
  useEffect(() => {
    if (isMobile) window.scrollTo(0, 0);
    // Only a new step, not a turned phone
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStepIndex]);

  if (pageLoad) return <PageLoading />;

  return (
    <div>
      <Button type="text" icon={<ArrowLeftOutlined />} onClick={handleBackToCampaign} style={styles.backBtn}>
        {t('createCharacter.backToCampaign')}
      </Button>

      <div className="forge-layout">
        <section style={styles.main}>
          <div style={styles.eyebrow}>
            <UserAddOutlined />
            <span>{t('createCharacter.badge')}</span>
          </div>
          <div style={styles.titleRow}>
            <h1 style={styles.title}>{t('createCharacter.title')}</h1>
            <Tooltip title={t('createCharacter.random.tooltip')}>
              <Button
                size="large"
                icon={<DiceIcon />}
                loading={generateLoad}
                disabled={submitLoad}
                onClick={handleOpenRandom}
              >
                {t('createCharacter.random.button')}
              </Button>
            </Tooltip>
            <RandomCharacterModal
              isOpen={isRandomOpen}
              isRolling={generateLoad}
              onClose={handleCloseRandom}
              onRoll={handleGenerateRandom}
            />
          </div>
          <p style={styles.subtitle}>{t(`createCharacter.stepSubtitles.${currentStep}`)}</p>

          <StepProgress
            current={currentStepIndex}
            style={styles.steps}
            steps={steps.map((step) => ({ key: step, title: t(`createCharacter.steps.${step}`) }))}
          />

          {currentStep === CreateCharacterStepEnum.ORIGIN && (
            <CharacterOriginStep
              name={name}
              alignment={alignment}
              races={races}
              classes={classes}
              selectedRaceId={selectedRace?.id ?? null}
              selectedClassId={selectedClass?.id ?? null}
              onChangeName={handleChangeName}
              onChangeAlignment={handleChangeAlignment}
              onSelectRace={handleSelectRace}
              onSelectClass={handleSelectClass}
            />
          )}

          {currentStep === CreateCharacterStepEnum.ABILITIES && (
            <CharacterAbilityStep
              baseStats={baseStats}
              finalStats={finalStats}
              pointsRemaining={pointsRemaining}
              bonusMajor={bonusMajor}
              bonusMinor={bonusMinor}
              canIncreaseStat={canIncreaseStat}
              canDecreaseStat={canDecreaseStat}
              onIncreaseStat={handleIncreaseStat}
              onDecreaseStat={handleDecreaseStat}
              onChangeBonusMajor={handleChangeBonusMajor}
              onChangeBonusMinor={handleChangeBonusMinor}
            />
          )}

          {currentStep === CreateCharacterStepEnum.SKILLS && (
            <CharacterSkillStep
              finalStats={finalStats}
              skillProficiencies={skillProficiencies}
              onToggleSkill={handleToggleSkill}
            />
          )}

          {currentStep === CreateCharacterStepEnum.SPELLS && spellcasting && (
            <CharacterSpellStep spellcasting={spellcasting} spellIds={spellIds} onToggleSpell={handleToggleSpell} />
          )}

          {currentStep === CreateCharacterStepEnum.PERSONA && (
            <CharacterPersonaStep persona={persona} onChangePersona={handleChangePersona} />
          )}

          {currentStep === CreateCharacterStepEnum.REVIEW && (
            <CharacterReviewStep
              name={name}
              alignmentKey={alignmentKey}
              selectedRace={selectedRace}
              selectedClass={selectedClass}
              baseStats={baseStats}
              finalStats={finalStats}
              bonusMajor={bonusMajor}
              bonusMinor={bonusMinor}
              skillProficiencies={skillProficiencies}
              hasSpellcasting={spellcasting !== null}
              chosenSpells={chosenSpells}
              persona={persona}
              onEditStep={handleGoToStep}
            />
          )}

          <div className="step-actions" style={styles.actions}>
            <Button size="large" onClick={handlePreviousStep} disabled={currentStepIndex === 0 || submitLoad}>
              {t('createCharacter.previous')}
            </Button>
            {isLastStep ? (
              <Button
                type="primary"
                size="large"
                icon={<FireOutlined />}
                loading={submitLoad}
                onClick={handleSubmit}
              >
                {t('createCharacter.submit')}
              </Button>
            ) : (
              <Button
                type="primary"
                size="large"
                icon={<ArrowRightOutlined />}
                iconPosition="end"
                disabled={!canProceed}
                onClick={handleNextStep}
              >
                {t('createCharacter.next')}
              </Button>
            )}
          </div>
        </section>

        <CharacterSummaryPanel
          name={name}
          selectedRace={selectedRace}
          selectedClass={selectedClass}
          finalStats={finalStats}
          maxHp={maxHp}
          armorClass={armorClass}
          raceTraits={raceTraits}
          classFeatures={classFeatures}
          startingResources={startingResources}
        />
      </div>
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  backBtn: {
    color: palette.inkMuted,
    padding: '0 8px',
    marginLeft: '-8px',
    marginBottom: '20px',
  },
  main: {
    minWidth: 0,
  },
  eyebrow: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    color: palette.bronze,
    fontSize: '13px',
    letterSpacing: '2px',
    textTransform: 'uppercase',
    marginBottom: '6px',
  },
  titleRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: '12px',
    margin: '0 0 12px',
  },
  title: {
    fontFamily: 'var(--font-display)',
    fontSize: 'clamp(36px, 5vw, 52px)',
    fontWeight: 700,
    lineHeight: 1.1,
    color: palette.ink,
    margin: 0,
  },
  subtitle: {
    color: palette.inkMuted,
    fontSize: '17px',
    maxWidth: '760px',
    marginBottom: '24px',
  },
  steps: {
    marginBottom: '28px',
  },
  actions: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: '12px',
    marginTop: '32px',
  },
};
