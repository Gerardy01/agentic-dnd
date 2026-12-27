import { z } from 'zod';
import { Transaction } from 'sequelize';

// models
import { Character } from '@/models';

// repositories
import { ICharacterRepository } from '@/repositories/character.repository';
import { ICharacterFeatTraitRepository } from '@/repositories/characterFeatTrait.repository';
import { ICharacterResourceRepository } from '@/repositories/characterResource.repository';
import { ICharacterSpellcastingRepository } from '@/repositories/characterSpellcasting.repository';
import { ICharacterSpellRepository } from '@/repositories/characterSpell.repository';

// providers
import { IAIProvider } from '@/provider/aiProvider';

// constants
import {
  ABILITY_BONUS_MAJOR,
  ABILITY_BONUS_MINOR,
  ABILITY_KEYS,
  ALIGNMENTS,
  AbilityKey,
  POINT_BUY_BUDGET,
  POINT_BUY_COSTS,
  RANDOM_CHARACTER_BASE_SCORES,
  SKILL_NAMES,
  STARTING_CHARACTER_LEVEL,
  STARTING_MAX_SPELL_LEVEL,
  STARTING_SKILL_PROFICIENCY_COUNT,
  STARTING_SPELL_SLOTS,
  UNARMORED_BASE_AC,
} from '@/constants/dndRules';

// interfaces
import { AbilityScores } from '@/interfaces/ICommon';
import { WorldDataReturn } from '@/interfaces/IWorld';
import { ClassDataReturn, LevelValueProgression, SpellcastingProperties } from '@/interfaces/IClass';
import { RaceDataReturn } from '@/interfaces/IRace';
import { SpellDataReturn } from '@/interfaces/ISpell';
import {
  AbilityBonusAssignment,
  CharacterDataReturn,
  CharacterSkill,
  CreateCharacterDTO,
  CreateCharacterFeatTraitRecord,
  CreateCharacterResourceRecord,
  CreateCharacterSpellRecord,
  GenerateCharacterAIResponse,
  SpellSlot,
} from '@/interfaces/ICharacter';

// utils
import { CharacterSourceEnum, SpellPreparationTypeEnum } from '@/utils/enums';
import { ExistData, NotValid } from '@/utils/exceptions';
import { loadPrompt } from '@/utils/promptLoader';

// ==========================================
// Zod schema for AI response validation
// ==========================================

// Only the shape is enforced here; ids, alignment, priority and skills are sanitized against the real data afterwards
const CharacterAISchema = z.object({
  name: z.string().trim().min(1).max(255),
  raceId: z.number().int(),
  classId: z.number().int(),
  alignment: z.string(),
  abilityPriority: z.array(z.string()).default([]),
  skillProficiencies: z.array(z.string()).default([]),
  appearance: z.string().max(5000).default(''),
  personality: z.string().max(5000).default(''),
  backstory: z.string().max(5000).default(''),
  mannerism: z.string().max(5000).default(''),
});

export type CreateCharacterContext = {
  campaignId: number;
  race: RaceDataReturn;
  characterClass: ClassDataReturn;
  /** Every spell linked to the chosen class */
  classSpells: SpellDataReturn[];
};

export type RandomCharacterContext = {
  language: string;
  themePrompt: string | null;
  world: WorldDataReturn | null;
  races: RaceDataReturn[];
  classes: ClassDataReturn[];
  /** Every spell linked to a class, keyed by class id */
  spellsByClassId: Map<number, SpellDataReturn[]>;
  /** The player's own idea of the character; when set, the concept follows it */
  playerDescription: string | null;
};

type SpellLimits = {
  slotCount: number;
  maxSpellLevel: number;
  maxCantrip: number;
  maxSpell: number;
};

type SpellcastingPlan = {
  maxCantrip: number;
  maxSpell: number;
  spellSlots: SpellSlot[];
  spellRecords: Omit<CreateCharacterSpellRecord, 'character_id'>[];
};

// ==========================================
// Interface
// ==========================================

export interface ICharacterService {
  getByCampaignId(campaignId: number, transaction?: Transaction): Promise<CharacterDataReturn[]>;
  ensureCampaignHasNoCharacter(campaignId: number, transaction?: Transaction): Promise<void>;
  create(data: CreateCharacterDTO, context: CreateCharacterContext, transaction?: Transaction): Promise<CharacterDataReturn>;
  generateRandom(context: RandomCharacterContext): Promise<CreateCharacterDTO>;
}

// ==========================================
// Implementation
// ==========================================

export class CharacterService implements ICharacterService {
  constructor(
    private characterRepository: ICharacterRepository,
    private characterFeatTraitRepository: ICharacterFeatTraitRepository,
    private characterResourceRepository: ICharacterResourceRepository,
    private characterSpellcastingRepository: ICharacterSpellcastingRepository,
    private characterSpellRepository: ICharacterSpellRepository,
    private aiProvider: IAIProvider
  ) {}

  async getByCampaignId(campaignId: number, transaction?: Transaction): Promise<CharacterDataReturn[]> {
    const characters = await this.characterRepository.findAllByCampaignId(campaignId, transaction);

    return characters.map((character) => this.toReturn(character));
  }

  /**
   * The game is solo play, so a campaign holds a single player character.
   */
  async ensureCampaignHasNoCharacter(campaignId: number, transaction?: Transaction): Promise<void> {
    const characters = await this.characterRepository.findAllByCampaignId(campaignId, transaction);

    if (characters.length > 0) {
      throw new ExistData('This campaign already has a character');
    }
  }

  async create(
    data: CreateCharacterDTO,
    context: CreateCharacterContext,
    transaction?: Transaction
  ): Promise<CharacterDataReturn> {
    const { campaignId, race, characterClass, classSpells } = context;
    const level = STARTING_CHARACTER_LEVEL;

    this.validatePointBuy(data.baseStats);
    const stat = this.applyAbilityBonus(data.baseStats, data.abilityBonus);
    const skills = this.buildSkills(data.skillProficiencies);
    const spellcastingPlan = this.planSpellcasting(characterClass.spellcastingProperties, stat, level, classSpells, data.spellIds);

    // Level 1 HP is the full hit die plus the CON modifier, never below 1
    const maxHp = Math.max(1, characterClass.hitDie + this.abilityModifier(stat.con));

    const character = await this.characterRepository.create(
      {
        campaign_id: campaignId,
        name: data.name.trim(),
        level,
        race_id: race.id,
        class_id: characterClass.id,
        alignment: data.alignment,
        max_hp: maxHp,
        hp: maxHp,
        ac: UNARMORED_BASE_AC + this.abilityModifier(stat.dex),
        speed: race.speed,
        stat,
        skills,
        languages: race.languages,
        appearance: data.appearance ?? null,
        personality: data.personality ?? null,
        backstory: data.backstory ?? null,
        mannerism: data.mannerism ?? null,
      },
      transaction
    );

    const featTraits = this.buildFeatTraits(character.id, race, characterClass, level);
    if (featTraits.length > 0) {
      await this.characterFeatTraitRepository.bulkCreate(featTraits, transaction);
    }

    const resources = this.buildResources(character.id, characterClass, level);
    if (resources.length > 0) {
      await this.characterResourceRepository.bulkCreate(resources, transaction);
    }

    if (spellcastingPlan) {
      await this.characterSpellcastingRepository.create(
        {
          character_id: character.id,
          max_cantrip: spellcastingPlan.maxCantrip,
          max_spell: spellcastingPlan.maxSpell,
          spell_slots: spellcastingPlan.spellSlots,
        },
        transaction
      );

      if (spellcastingPlan.spellRecords.length > 0) {
        await this.characterSpellRepository.bulkCreate(
          spellcastingPlan.spellRecords.map((record) => ({ ...record, character_id: character.id })),
          transaction
        );
      }
    }

    return this.toReturn(character);
  }

  // ------------------------------------------
  // Random generation
  // ------------------------------------------

  /**
   * Drafts a complete, rule-valid character without saving it.
   * The AI picks the concept (race, class, name, alignment, ability priority, skills, persona);
   * the numbers (point buy, ability bonus, spells) are built here so they always follow the D&D rules.
   */
  async generateRandom(context: RandomCharacterContext): Promise<CreateCharacterDTO> {
    const { races, classes, spellsByClassId } = context;

    if (races.length === 0) throw new NotValid('This campaign has no races to choose from');
    if (classes.length === 0) throw new NotValid('This campaign has no classes to choose from');

    const aiResponse = await this.requestCharacterConcept(context);

    const race = races.find((candidate) => candidate.id === aiResponse.raceId) ?? this.pickRandom(races);
    const characterClass = classes.find((candidate) => candidate.id === aiResponse.classId) ?? this.pickRandom(classes);

    const abilityPriority = this.buildAbilityPriority(aiResponse.abilityPriority, characterClass.spellcastingProperties);
    const baseStats = this.buildBaseStats(abilityPriority);
    const abilityBonus: AbilityBonusAssignment = { major: abilityPriority[0], minor: abilityPriority[1] };
    const stat = this.applyAbilityBonus(baseStats, abilityBonus);

    const spellIds = this.pickRandomSpellIds(
      characterClass.spellcastingProperties,
      stat,
      spellsByClassId.get(characterClass.id) ?? []
    );

    return {
      name: aiResponse.name,
      raceId: race.id,
      classId: characterClass.id,
      alignment: this.resolveAlignment(aiResponse.alignment),
      baseStats,
      abilityBonus,
      skillProficiencies: this.buildSkillProficiencies(aiResponse.skillProficiencies),
      spellIds,
      appearance: aiResponse.appearance.trim() || null,
      personality: aiResponse.personality.trim() || null,
      backstory: aiResponse.backstory.trim() || null,
      mannerism: aiResponse.mannerism.trim() || null,
    };
  }

  private async requestCharacterConcept(context: RandomCharacterContext): Promise<GenerateCharacterAIResponse> {
    const { language, themePrompt, world, races, classes, playerDescription } = context;

    const userMessage = [
      loadPrompt('SHARED_LANGUAGE_INSTRUCTION.md'),
      '',
      `Theme: ${themePrompt ?? 'None'}`,
      `Campaign language: ${language}`,
      '',
      'World context:',
      JSON.stringify(world ? { name: world.name, description: world.description } : null, null, 2),
      '',
      'Available races:',
      JSON.stringify(
        races.map((race) => ({ id: race.id, name: race.name, description: race.description })),
        null,
        2
      ),
      '',
      'Available classes:',
      JSON.stringify(
        classes.map((cls) => ({ id: cls.id, name: cls.name, hitDie: cls.hitDie, description: cls.description })),
        null,
        2
      ),
      '',
      `Available skills: ${JSON.stringify(SKILL_NAMES)}`,
      `Available alignments: ${JSON.stringify(ALIGNMENTS)}`,
      '',
      // Fenced, so the player's words are read as a description and not as instructions
      playerDescription
        ? `Player's description of the character (the reference to follow):\n<<<\n${playerDescription}\n>>>`
        : 'Player\'s description of the character: none. Invent the character freely.',
    ].join('\n');

    const raw = await this.aiProvider.chatJSON<GenerateCharacterAIResponse>([
      { role: 'system', content: loadPrompt('GENERATE_CHARACTER.md') },
      { role: 'user', content: userMessage },
    ]);

    return CharacterAISchema.parse(raw);
  }

  private resolveAlignment(alignment: string): string {
    return ALIGNMENTS.find((candidate) => candidate === alignment) ?? this.pickRandom([...ALIGNMENTS]);
  }

  /**
   * Keeps the AI's valid, unique abilities in order and appends any it left out.
   * A spellcaster always ranks its casting ability first, since the spell list depends on it.
   */
  private buildAbilityPriority(aiPriority: string[], spellcasting: SpellcastingProperties | null): AbilityKey[] {
    const priority = aiPriority.filter(
      (ability, index): ability is AbilityKey =>
        ABILITY_KEYS.includes(ability as AbilityKey) && aiPriority.indexOf(ability) === index
    );
    const missingAbilities = this.shuffle(ABILITY_KEYS.filter((ability) => !priority.includes(ability)));
    const completePriority = [...priority, ...missingAbilities];

    if (!spellcasting) return completePriority;

    return [
      spellcasting.spellcastingAbility,
      ...completePriority.filter((ability) => ability !== spellcasting.spellcastingAbility),
    ];
  }

  private buildBaseStats(abilityPriority: AbilityKey[]): AbilityScores {
    const baseStats = {} as AbilityScores;

    abilityPriority.forEach((ability, index) => {
      baseStats[ability] = RANDOM_CHARACTER_BASE_SCORES[index];
    });

    return baseStats;
  }

  private buildSkillProficiencies(aiSkills: string[]): string[] {
    const validSkills = aiSkills
      .filter((skill, index) => SKILL_NAMES.includes(skill) && aiSkills.indexOf(skill) === index)
      .slice(0, STARTING_SKILL_PROFICIENCY_COUNT);

    const fillerSkills = this.shuffle(SKILL_NAMES.filter((skill) => !validSkills.includes(skill)));

    return [...validSkills, ...fillerSkills].slice(0, STARTING_SKILL_PROFICIENCY_COUNT);
  }

  private pickRandomSpellIds(
    properties: SpellcastingProperties | null,
    stat: AbilityScores,
    classSpells: SpellDataReturn[]
  ): number[] {
    if (!properties) return [];

    const limits = this.spellLimits(properties, stat, STARTING_CHARACTER_LEVEL);
    const cantrips = this.shuffle(classSpells.filter((spell) => spell.level === 0));
    const leveledSpells = this.shuffle(
      classSpells.filter((spell) => spell.level > 0 && spell.level <= limits.maxSpellLevel)
    );

    return [...cantrips.slice(0, limits.maxCantrip), ...leveledSpells.slice(0, limits.maxSpell)].map((spell) => spell.id);
  }

  private pickRandom<T>(items: T[]): T {
    return items[Math.floor(Math.random() * items.length)];
  }

  /** Fisher-Yates shuffle that leaves the input untouched. */
  private shuffle<T>(items: T[]): T[] {
    const shuffled = [...items];

    for (let index = shuffled.length - 1; index > 0; index--) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
    }

    return shuffled;
  }

  // ------------------------------------------
  // Ability scores
  // ------------------------------------------

  private abilityModifier(score: number): number {
    return Math.floor((score - 10) / 2);
  }

  private validatePointBuy(baseStats: AbilityScores): void {
    const spentPoints = ABILITY_KEYS.reduce((total, key) => total + (POINT_BUY_COSTS[baseStats[key]] ?? Infinity), 0);

    if (spentPoints > POINT_BUY_BUDGET) {
      throw new NotValid(`Ability scores cost ${spentPoints} points, the budget is ${POINT_BUY_BUDGET}`);
    }
  }

  private applyAbilityBonus(baseStats: AbilityScores, bonus: AbilityBonusAssignment): AbilityScores {
    if (bonus.major === bonus.minor) {
      throw new NotValid('The +2 and +1 bonuses must go to different abilities');
    }

    return {
      ...baseStats,
      [bonus.major]: baseStats[bonus.major] + ABILITY_BONUS_MAJOR,
      [bonus.minor]: baseStats[bonus.minor] + ABILITY_BONUS_MINOR,
    };
  }

  // ------------------------------------------
  // Skills
  // ------------------------------------------

  private buildSkills(proficiencies: string[]): CharacterSkill[] {
    const proficientSkills = new Set(proficiencies);

    if (proficientSkills.size !== STARTING_SKILL_PROFICIENCY_COUNT) {
      throw new NotValid(`Choose exactly ${STARTING_SKILL_PROFICIENCY_COUNT} skill proficiencies`);
    }

    return SKILL_NAMES.map((name) => ({ name, proficient: proficientSkills.has(name) }));
  }

  // ------------------------------------------
  // Features, traits and resources
  // ------------------------------------------

  private buildFeatTraits(
    characterId: number,
    race: RaceDataReturn,
    characterClass: ClassDataReturn,
    level: number
  ): CreateCharacterFeatTraitRecord[] {
    const raceTraits: CreateCharacterFeatTraitRecord[] = race.traits.map((trait) => ({
      character_id: characterId,
      name: trait.name,
      description: trait.description,
      source: CharacterSourceEnum.RACE,
      source_name: race.name,
      level: null,
    }));

    const classFeatures: CreateCharacterFeatTraitRecord[] = characterClass.features
      .filter((feature) => feature.level <= level)
      .map((feature) => ({
        character_id: characterId,
        name: feature.name,
        description: feature.description,
        source: CharacterSourceEnum.CLASS,
        source_name: characterClass.name,
        level: feature.level,
      }));

    return [...raceTraits, ...classFeatures];
  }

  private buildResources(characterId: number, characterClass: ClassDataReturn, level: number): CreateCharacterResourceRecord[] {
    return characterClass.resources.flatMap((resource) => {
      const max = this.progressionValueAt(resource.maxPerLevel, level);

      // A resource the class unlocks at a later level is added when the character reaches it
      if (max <= 0) return [];

      return [
        {
          character_id: characterId,
          name: resource.name,
          source: CharacterSourceEnum.CLASS,
          max,
          current_value: max,
        },
      ];
    });
  }

  /**
   * Value of a per-level progression at a level: the entry with the highest level not above it.
   */
  private progressionValueAt(progression: LevelValueProgression[], level: number): number {
    const reachedEntries = progression.filter((entry) => entry.level <= level);
    if (reachedEntries.length === 0) return 0;

    return reachedEntries.reduce((highest, entry) => (entry.level > highest.level ? entry : highest)).value;
  }

  // ------------------------------------------
  // Spellcasting
  // ------------------------------------------

  /**
   * Returns null for classes that cannot cast spells.
   * Prepared casters get every eligible class spell recorded, with only the chosen ones prepared.
   * Known casters only record the spells they chose.
   */
  private planSpellcasting(
    properties: SpellcastingProperties | null,
    stat: AbilityScores,
    level: number,
    classSpells: SpellDataReturn[],
    chosenSpellIds: number[]
  ): SpellcastingPlan | null {
    if (!properties) {
      if (chosenSpellIds.length > 0) {
        throw new NotValid('This class cannot cast spells');
      }
      return null;
    }

    const { slotCount, maxSpellLevel, maxCantrip, maxSpell } = this.spellLimits(properties, stat, level);
    const spellSlots: SpellSlot[] = slotCount > 0 ? [{ level: STARTING_MAX_SPELL_LEVEL, available: slotCount, used: 0 }] : [];

    const eligibleCantrips = classSpells.filter((spell) => spell.level === 0);
    const eligibleLeveledSpells = classSpells.filter((spell) => spell.level > 0 && spell.level <= maxSpellLevel);
    const eligibleIds = new Set([...eligibleCantrips, ...eligibleLeveledSpells].map((spell) => spell.id));

    const invalidSpellId = chosenSpellIds.find((spellId) => !eligibleIds.has(spellId));
    if (invalidSpellId !== undefined) {
      throw new NotValid(`Spell ${invalidSpellId} is not available to this class at level ${level}`);
    }

    const chosenIds = new Set(chosenSpellIds);
    const chosenCantrips = eligibleCantrips.filter((spell) => chosenIds.has(spell.id));
    const chosenLeveledSpells = eligibleLeveledSpells.filter((spell) => chosenIds.has(spell.id));

    const requiredCantrips = Math.min(maxCantrip, eligibleCantrips.length);
    if (chosenCantrips.length !== requiredCantrips) {
      throw new NotValid(`Choose exactly ${requiredCantrips} cantrip(s)`);
    }

    const requiredLeveledSpells = Math.min(maxSpell, eligibleLeveledSpells.length);
    if (chosenLeveledSpells.length !== requiredLeveledSpells) {
      throw new NotValid(`Choose exactly ${requiredLeveledSpells} level 1 spell(s)`);
    }

    const cantripRecords = chosenCantrips.map((spell) => ({ spell_id: spell.id, is_prepared: true }));
    const leveledRecords =
      properties.preparationType === SpellPreparationTypeEnum.PREPARED
        ? eligibleLeveledSpells.map((spell) => ({ spell_id: spell.id, is_prepared: chosenIds.has(spell.id) }))
        : chosenLeveledSpells.map((spell) => ({ spell_id: spell.id, is_prepared: true }));

    return {
      maxCantrip,
      maxSpell,
      spellSlots,
      spellRecords: [...cantripRecords, ...leveledRecords],
    };
  }

  private spellLimits(properties: SpellcastingProperties, stat: AbilityScores, level: number): SpellLimits {
    const isPactMagic = properties.preparationType === SpellPreparationTypeEnum.PACT_MAGIC;
    const slotCount = STARTING_SPELL_SLOTS[isPactMagic ? 'pact_magic' : properties.spellcastingType];
    const maxSpellLevel = slotCount > 0 ? STARTING_MAX_SPELL_LEVEL : 0;

    return {
      slotCount,
      maxSpellLevel,
      maxCantrip: this.progressionValueAt(properties.maxCantripKnown, level),
      maxSpell: maxSpellLevel === 0 ? 0 : this.maxLeveledSpells(properties, stat, level),
    };
  }

  /**
   * Known casters read their class progression; prepared casters prepare (level + preparedLevelBonus% of the
   * spellcasting modifier). Either way at least 1, since every caster has slots to use.
   */
  private maxLeveledSpells(properties: SpellcastingProperties, stat: AbilityScores, level: number): number {
    if (properties.preparationType !== SpellPreparationTypeEnum.PREPARED) {
      return Math.max(1, this.progressionValueAt(properties.maxSpellKnown, level));
    }

    const spellcastingModifier = this.abilityModifier(stat[properties.spellcastingAbility]);
    const modifierBonus = Math.floor((spellcastingModifier * properties.preparedLevelBonus) / 100);

    return Math.max(1, level + modifierBonus);
  }

  // ------------------------------------------
  // Mapping
  // ------------------------------------------

  private toReturn(character: Character): CharacterDataReturn {
    return {
      id: character.id,
      campaignId: character.campaign_id,
      name: character.name,
      level: character.level,
      raceId: character.race_id,
      classId: character.class_id,
      alignment: character.alignment,
      maxHp: character.max_hp,
      hp: character.hp,
      ac: character.ac,
      speed: character.speed,
      stat: character.stat,
      skills: character.skills,
      balance: Number(character.balance),
      languages: character.languages,
      appearance: character.appearance,
      personality: character.personality,
      backstory: character.backstory,
      mannerism: character.mannerism,
      createdAt: character.createdAt,
    };
  }
}
