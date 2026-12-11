import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

// hooks
import { useTranslation } from 'react-i18next';
import useNotification from '@/hooks/global/useNotification';
import useStaticModal from '@/hooks/global/useStaticModal';

// api
import { characterApi, classApi, raceApi } from '@/api';

// constants
import {
  ALIGNMENTS,
  ABILITY_BONUS_MAJOR,
  ABILITY_BONUS_MINOR,
  ABILITY_KEYS,
  POINT_BUY_BUDGET,
  POINT_BUY_COSTS,
  POINT_BUY_MAX_SCORE,
  POINT_BUY_MIN_SCORE,
  STARTING_CHARACTER_LEVEL,
  STARTING_MAX_SPELL_LEVEL,
  STARTING_SKILL_PROFICIENCY_COUNT,
  STARTING_SPELL_SLOTS,
  UNARMORED_BASE_AC,
  type AlignmentKey,
} from '@/constants/dndRules';

// utils
import { abilityModifier, progressionValueAt } from '@/utils/characterRules';

// interfaces
import type { ErrorResponse } from '@/models/globalInterfaces';
import type { AbilityKey, AbilityScores } from '@/models/characterInterfaces';
import type { ClassDataReturn, ClassFeature, ClassResourceDataReturn } from '@/models/classInterfaces';
import type { RaceDataReturn, RaceTrait } from '@/models/raceInterfaces';
import type { SpellDataReturn } from '@/models/spellInterfaces';

export const CreateCharacterStepEnum = {
  ORIGIN: 'origin',
  ABILITIES: 'abilities',
  SKILLS: 'skills',
  SPELLS: 'spells',
  PERSONA: 'persona',
  REVIEW: 'review',
} as const;

export type CreateCharacterStepType = (typeof CreateCharacterStepEnum)[keyof typeof CreateCharacterStepEnum];

export type PersonaField = 'appearance' | 'personality' | 'backstory' | 'mannerism';

export type PersonaValues = Record<PersonaField, string>;

export interface StartingResource {
  name: string;
  description: string | null;
  max: number;
}

export interface SpellcastingSummary {
  ability: AbilityKey;
  isPrepared: boolean;
  slotCount: number;
  maxCantrip: number;
  maxSpell: number;
  requiredCantrips: number;
  requiredLeveledSpells: number;
  availableCantrips: SpellDataReturn[];
  availableLeveledSpells: SpellDataReturn[];
}

const DEFAULT_BASE_STATS: AbilityScores = {
  str: POINT_BUY_MIN_SCORE,
  dex: POINT_BUY_MIN_SCORE,
  con: POINT_BUY_MIN_SCORE,
  int: POINT_BUY_MIN_SCORE,
  wis: POINT_BUY_MIN_SCORE,
  cha: POINT_BUY_MIN_SCORE,
};

const EMPTY_PERSONA: PersonaValues = {
  appearance: '',
  personality: '',
  backstory: '',
  mannerism: '',
};

// Only spellcasting classes get the spells step; review is always last
const buildSteps = (hasSpellcasting: boolean): CreateCharacterStepType[] => [
  CreateCharacterStepEnum.ORIGIN,
  CreateCharacterStepEnum.ABILITIES,
  CreateCharacterStepEnum.SKILLS,
  ...(hasSpellcasting ? [CreateCharacterStepEnum.SPELLS] : []),
  CreateCharacterStepEnum.PERSONA,
  CreateCharacterStepEnum.REVIEW,
];

const toNullableText = (value: string): string | null => (value.trim() ? value.trim() : null);

interface UseCreateCharacterReturn {
  pageLoad: boolean;
  submitLoad: boolean;
  generateLoad: boolean;
  races: RaceDataReturn[];
  classes: ClassDataReturn[];
  steps: CreateCharacterStepType[];
  currentStep: CreateCharacterStepType;
  currentStepIndex: number;
  isLastStep: boolean;
  canProceed: boolean;
  name: string;
  alignment: string | null;
  selectedRace: RaceDataReturn | null;
  selectedClass: ClassDataReturn | null;
  baseStats: AbilityScores;
  finalStats: AbilityScores;
  pointsRemaining: number;
  bonusMajor: AbilityKey | null;
  bonusMinor: AbilityKey | null;
  skillProficiencies: string[];
  spellIds: number[];
  persona: PersonaValues;
  alignmentKey: AlignmentKey | null;
  chosenSpells: SpellDataReturn[];
  maxHp: number | null;
  armorClass: number;
  raceTraits: RaceTrait[];
  classFeatures: ClassFeature[];
  startingResources: StartingResource[];
  spellcasting: SpellcastingSummary | null;
  canIncreaseStat: (key: AbilityKey) => boolean;
  canDecreaseStat: (key: AbilityKey) => boolean;
  handleChangeName: (value: string) => void;
  handleChangeAlignment: (value: string | null) => void;
  handleSelectRace: (raceId: number) => void;
  handleSelectClass: (classId: number) => void;
  handleIncreaseStat: (key: AbilityKey) => void;
  handleDecreaseStat: (key: AbilityKey) => void;
  handleChangeBonusMajor: (key: AbilityKey) => void;
  handleChangeBonusMinor: (key: AbilityKey) => void;
  handleToggleSkill: (skillName: string) => void;
  handleToggleSpell: (spell: SpellDataReturn) => void;
  handleChangePersona: (field: PersonaField, value: string) => void;
  handleNextStep: () => void;
  handlePreviousStep: () => void;
  handleGoToStep: (step: CreateCharacterStepType) => void;
  handleSubmit: () => Promise<void>;
  isRandomOpen: boolean;
  handleOpenRandom: () => void;
  handleCloseRandom: () => void;
  /** Rolls a character; `description` (optional) is the player's idea the AI follows */
  handleGenerateRandom: (description: string) => Promise<void>;
  handleBackToCampaign: () => void;
}

export default function useCreateCharacter(): UseCreateCharacterReturn {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { successNotification } = useNotification();
  const { errorModal, serverErrorModal } = useStaticModal();

  const campaignId = Number(id);
  const level = STARTING_CHARACTER_LEVEL;

  const [pageLoad, setPageLoad] = useState<boolean>(true);
  const [submitLoad, setSubmitLoad] = useState<boolean>(false);
  const [generateLoad, setGenerateLoad] = useState<boolean>(false);
  const [isRandomOpen, setIsRandomOpen] = useState<boolean>(false);
  const [races, setRaces] = useState<RaceDataReturn[]>([]);
  const [classes, setClasses] = useState<ClassDataReturn[]>([]);
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);

  const [name, setName] = useState<string>('');
  const [alignment, setAlignment] = useState<string | null>(null);
  const [raceId, setRaceId] = useState<number | null>(null);
  const [classId, setClassId] = useState<number | null>(null);
  const [baseStats, setBaseStats] = useState<AbilityScores>(DEFAULT_BASE_STATS);
  const [bonusMajor, setBonusMajor] = useState<AbilityKey | null>(null);
  const [bonusMinor, setBonusMinor] = useState<AbilityKey | null>(null);
  const [skillProficiencies, setSkillProficiencies] = useState<string[]>([]);
  const [spellIds, setSpellIds] = useState<number[]>([]);
  const [persona, setPersona] = useState<PersonaValues>(EMPTY_PERSONA);

  // A campaign holds one character, so an existing one goes straight to play
  useEffect(() => {
    const loadCreationData = async (): Promise<void> => {
      if (!campaignId || isNaN(campaignId)) {
        navigate('/campaigns');
        return;
      }

      setPageLoad(true);
      try {
        const [[charactersErr, characters], [racesErr, raceList], [classesErr, classList]] = await Promise.all([
          characterApi.getCharacters(campaignId),
          raceApi.getRaces(campaignId),
          classApi.getClasses(campaignId),
        ]);

        if (charactersErr || racesErr || classesErr) {
          serverErrorModal();
          navigate(`/campaigns/${campaignId}`);
          return;
        }

        if (characters.length > 0) {
          navigate(`/campaigns/${campaignId}/play`, { replace: true });
          return;
        }

        setRaces(raceList);
        setClasses(classList);
      } finally {
        setPageLoad(false);
      }
    };

    loadCreationData();
    // Runs once per campaign; the modal helpers are recreated on every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaignId, navigate]);

  // ------------------------------------------
  // Derived character values
  // ------------------------------------------

  const selectedRace = useMemo(() => races.find((race) => race.id === raceId) ?? null, [races, raceId]);
  const selectedClass = useMemo(() => classes.find((cls) => cls.id === classId) ?? null, [classes, classId]);

  const pointsSpent = ABILITY_KEYS.reduce((total, key) => total + POINT_BUY_COSTS[baseStats[key]], 0);
  const pointsRemaining = POINT_BUY_BUDGET - pointsSpent;

  const finalStats = useMemo<AbilityScores>(() => {
    const stats = { ...baseStats };
    if (bonusMajor) stats[bonusMajor] += ABILITY_BONUS_MAJOR;
    if (bonusMinor) stats[bonusMinor] += ABILITY_BONUS_MINOR;
    return stats;
  }, [baseStats, bonusMajor, bonusMinor]);

  const maxHp = selectedClass ? Math.max(1, selectedClass.hitDie + abilityModifier(finalStats.con)) : null;
  const armorClass = UNARMORED_BASE_AC + abilityModifier(finalStats.dex);

  const raceTraits = selectedRace?.traits ?? [];
  const classFeatures = useMemo(
    () => (selectedClass?.features ?? []).filter((feature) => feature.level <= level),
    [selectedClass, level]
  );

  const startingResources = useMemo<StartingResource[]>(
    () =>
      (selectedClass?.resources ?? []).flatMap((resource: ClassResourceDataReturn) => {
        const max = progressionValueAt(resource.maxPerLevel, level);
        return max > 0 ? [{ name: resource.name, description: resource.description, max }] : [];
      }),
    [selectedClass, level]
  );

  const spellcasting = useMemo<SpellcastingSummary | null>(() => {
    const properties = selectedClass?.spellcastingProperties;
    if (!selectedClass || !properties) return null;

    const isPactMagic = properties.preparationType === 'pact_magic';
    const slotCount = STARTING_SPELL_SLOTS[isPactMagic ? 'pact_magic' : properties.spellcastingType] ?? 0;
    const maxSpellLevel = slotCount > 0 ? STARTING_MAX_SPELL_LEVEL : 0;
    const isPrepared = properties.preparationType === 'prepared';

    const maxCantrip = progressionValueAt(properties.maxCantripKnown, level);
    const spellcastingModifier = abilityModifier(finalStats[properties.spellcastingAbility]);
    const preparedCount = isPrepared
      ? Math.max(1, level + Math.floor((spellcastingModifier * properties.preparedLevelBonus) / 100))
      : 0;
    // At least one: every caster has slots to use (same rule as the server)
    const knownCount = isPrepared ? 0 : Math.max(1, progressionValueAt(properties.maxSpellKnown, level));
    const maxSpell = maxSpellLevel === 0 ? 0 : isPrepared ? preparedCount : knownCount;

    // Only spells the class owns and a level 1 character can cast
    const availableCantrips = selectedClass.spells.filter((spell) => spell.level === 0);
    const availableLeveledSpells = selectedClass.spells.filter(
      (spell) => spell.level > 0 && spell.level <= maxSpellLevel
    );

    return {
      ability: properties.spellcastingAbility,
      isPrepared,
      slotCount,
      maxCantrip,
      maxSpell,
      requiredCantrips: Math.min(maxCantrip, availableCantrips.length),
      requiredLeveledSpells: Math.min(maxSpell, availableLeveledSpells.length),
      availableCantrips,
      availableLeveledSpells,
    };
  }, [selectedClass, finalStats, level]);

  const hasSpellcasting = spellcasting !== null;
  const steps = useMemo<CreateCharacterStepType[]>(() => buildSteps(hasSpellcasting), [hasSpellcasting]);

  const currentStep = steps[currentStepIndex] ?? CreateCharacterStepEnum.ORIGIN;
  const isLastStep = currentStepIndex === steps.length - 1;

  const chosenCantripCount = spellcasting
    ? spellcasting.availableCantrips.filter((spell) => spellIds.includes(spell.id)).length
    : 0;
  const chosenLeveledCount = spellcasting
    ? spellcasting.availableLeveledSpells.filter((spell) => spellIds.includes(spell.id)).length
    : 0;

  const isStepComplete = (step: CreateCharacterStepType): boolean => {
    if (step === CreateCharacterStepEnum.ORIGIN) {
      return name.trim().length > 0 && alignment !== null && selectedRace !== null && selectedClass !== null;
    }

    if (step === CreateCharacterStepEnum.ABILITIES) {
      return pointsRemaining >= 0 && bonusMajor !== null && bonusMinor !== null && bonusMajor !== bonusMinor;
    }

    if (step === CreateCharacterStepEnum.SKILLS) {
      return skillProficiencies.length === STARTING_SKILL_PROFICIENCY_COUNT;
    }

    if (step === CreateCharacterStepEnum.SPELLS) {
      if (!spellcasting) return true;
      return (
        chosenCantripCount === spellcasting.requiredCantrips &&
        chosenLeveledCount === spellcasting.requiredLeveledSpells
      );
    }

    return true;
  };

  const canProceed = isStepComplete(currentStep);

  const alignmentKey = ALIGNMENTS.find((option) => option.value === alignment)?.key ?? null;

  // Cantrips first, then leveled spells, in the order the class lists them
  const chosenSpells = useMemo<SpellDataReturn[]>(
    () =>
      spellcasting
        ? [...spellcasting.availableCantrips, ...spellcasting.availableLeveledSpells].filter((spell) =>
            spellIds.includes(spell.id)
          )
        : [],
    [spellcasting, spellIds]
  );

  // ------------------------------------------
  // Handlers
  // ------------------------------------------

  const canIncreaseStat = (key: AbilityKey): boolean => {
    const nextScore = baseStats[key] + 1;
    if (nextScore > POINT_BUY_MAX_SCORE) return false;

    const extraCost = POINT_BUY_COSTS[nextScore] - POINT_BUY_COSTS[baseStats[key]];
    return extraCost <= pointsRemaining;
  };

  const canDecreaseStat = (key: AbilityKey): boolean => baseStats[key] > POINT_BUY_MIN_SCORE;

  const handleIncreaseStat = (key: AbilityKey): void => {
    if (!canIncreaseStat(key)) return;
    setBaseStats((previous) => ({ ...previous, [key]: previous[key] + 1 }));
  };

  const handleDecreaseStat = (key: AbilityKey): void => {
    if (!canDecreaseStat(key)) return;
    setBaseStats((previous) => ({ ...previous, [key]: previous[key] - 1 }));
  };

  const handleChangeBonusMajor = (key: AbilityKey): void => {
    setBonusMajor(key);
    if (bonusMinor === key) setBonusMinor(null);
  };

  const handleChangeBonusMinor = (key: AbilityKey): void => {
    setBonusMinor(key);
    if (bonusMajor === key) setBonusMajor(null);
  };

  const handleSelectRace = (selectedRaceId: number): void => {
    setRaceId(selectedRaceId);
  };

  // Spells belong to a class, so switching class clears the chosen spells
  const handleSelectClass = (selectedClassId: number): void => {
    if (selectedClassId === classId) return;
    setClassId(selectedClassId);
    setSpellIds([]);
  };

  const handleToggleSkill = (skillName: string): void => {
    if (skillProficiencies.includes(skillName)) {
      setSkillProficiencies((previous) => previous.filter((skill) => skill !== skillName));
      return;
    }

    if (skillProficiencies.length >= STARTING_SKILL_PROFICIENCY_COUNT) return;
    setSkillProficiencies((previous) => [...previous, skillName]);
  };

  const handleToggleSpell = (spell: SpellDataReturn): void => {
    if (!spellcasting) return;

    if (spellIds.includes(spell.id)) {
      setSpellIds((previous) => previous.filter((spellId) => spellId !== spell.id));
      return;
    }

    const isCantrip = spell.level === 0;
    const chosenCount = isCantrip ? chosenCantripCount : chosenLeveledCount;
    const limit = isCantrip ? spellcasting.requiredCantrips : spellcasting.requiredLeveledSpells;
    if (chosenCount >= limit) return;

    setSpellIds((previous) => [...previous, spell.id]);
  };

  const handleChangePersona = (field: PersonaField, value: string): void => {
    setPersona((previous) => ({ ...previous, [field]: value }));
  };

  const handleNextStep = (): void => {
    if (!canProceed || isLastStep) return;
    setCurrentStepIndex((previous) => previous + 1);
  };

  const handlePreviousStep = (): void => {
    if (currentStepIndex === 0) return;
    setCurrentStepIndex((previous) => previous - 1);
  };

  // Lets the review page jump back to a step to edit it
  const handleGoToStep = (step: CreateCharacterStepType): void => {
    const stepIndex = steps.indexOf(step);
    if (stepIndex === -1) return;
    setCurrentStepIndex(stepIndex);
  };

  const handleBackToCampaign = (): void => {
    navigate(`/campaigns/${campaignId}`);
  };

  // A character created elsewhere in the meantime sends the player straight to play
  const handleRequestError = (err: ErrorResponse): void => {
    if (err.status === 409) {
      navigate(`/campaigns/${campaignId}/play`, { replace: true });
      return;
    }

    if (err.status === 400 || err.status === 422 || err.status === 404) {
      const schemaError = err.response?.data?.schemaErrors?.[0];
      const message = schemaError
        ? `${schemaError.field}: ${schemaError.message}`
        : err.response?.data?.message || t('global.serverError');
      errorModal(t('createCharacter.errorTitle'), message);
      return;
    }

    serverErrorModal();
  };

  const handleOpenRandom = (): void => {
    setIsRandomOpen(true);
  };

  const handleCloseRandom = (): void => {
    setIsRandomOpen(false);
  };

  const handleGenerateRandom = async (description: string): Promise<void> => {
    setGenerateLoad(true);
    try {
      const [err, draft] = await characterApi.generateRandomCharacter(campaignId, description);
      if (err) {
        handleRequestError(err);
        return;
      }

      const draftRace = races.find((race) => race.id === draft.raceId);
      const draftClass = classes.find((cls) => cls.id === draft.classId);
      if (!draftRace || !draftClass) {
        serverErrorModal();
        return;
      }

      setName(draft.name);
      setAlignment(draft.alignment);
      setRaceId(draftRace.id);
      setClassId(draftClass.id);
      setBaseStats(draft.baseStats);
      setBonusMajor(draft.abilityBonus.major);
      setBonusMinor(draft.abilityBonus.minor);
      setSkillProficiencies(draft.skillProficiencies);
      setSpellIds(draftClass.spellcastingProperties ? draft.spellIds : []);
      setPersona({
        appearance: draft.appearance ?? '',
        personality: draft.personality ?? '',
        backstory: draft.backstory ?? '',
        mannerism: draft.mannerism ?? '',
      });
      // Jump straight to review; the steps list follows the rolled class, which may change its length
      const draftSteps = buildSteps(draftClass.spellcastingProperties !== null);
      setCurrentStepIndex(draftSteps.indexOf(CreateCharacterStepEnum.REVIEW));
      setIsRandomOpen(false);

      successNotification(
        t('createCharacter.random.successTitle'),
        t('createCharacter.random.successMessage', { name: draft.name })
      );
    } finally {
      setGenerateLoad(false);
    }
  };

  const handleSubmit = async (): Promise<void> => {
    const incompleteStepIndex = steps.findIndex((step) => !isStepComplete(step));
    if (incompleteStepIndex !== -1) {
      setCurrentStepIndex(incompleteStepIndex);
      return;
    }

    if (!selectedRace || !selectedClass || !bonusMajor || !bonusMinor || !alignment) return;

    setSubmitLoad(true);
    try {
      const [err, character] = await characterApi.createCharacter(campaignId, {
        name: name.trim(),
        raceId: selectedRace.id,
        classId: selectedClass.id,
        alignment,
        baseStats,
        abilityBonus: { major: bonusMajor, minor: bonusMinor },
        skillProficiencies,
        spellIds: spellcasting ? spellIds : [],
        appearance: toNullableText(persona.appearance),
        personality: toNullableText(persona.personality),
        backstory: toNullableText(persona.backstory),
        mannerism: toNullableText(persona.mannerism),
      });

      if (err) {
        handleRequestError(err);
        return;
      }

      successNotification(
        t('createCharacter.successTitle'),
        t('createCharacter.successMessage', { name: character.name })
      );
      navigate(`/campaigns/${campaignId}/play`, { replace: true });
    } finally {
      setSubmitLoad(false);
    }
  };

  return {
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
    handleChangeName: setName,
    handleChangeAlignment: setAlignment,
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
  };
}
