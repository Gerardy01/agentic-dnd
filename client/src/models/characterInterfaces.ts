export type AbilityKey = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';

export type AbilityScores = Record<AbilityKey, number>;

export interface CharacterSkill {
  name: string;
  proficient: boolean;
}

export interface AbilityBonusAssignment {
  major: AbilityKey;
  minor: AbilityKey;
}

export interface CreateCharacterDTO {
  name: string;
  raceId: number;
  classId: number;
  alignment: string;
  baseStats: AbilityScores;
  abilityBonus: AbilityBonusAssignment;
  skillProficiencies: string[];
  spellIds: number[];
  appearance: string | null;
  personality: string | null;
  backstory: string | null;
  mannerism: string | null;
}

export type CharacterDataReturn = {
  id: number;
  campaignId: number;
  name: string;
  level: number;
  raceId: number | null;
  classId: number | null;
  alignment: string | null;
  maxHp: number;
  hp: number;
  ac: number;
  speed: number;
  stat: AbilityScores;
  skills: CharacterSkill[];
  balance: number;
  languages: string[];
  appearance: string | null;
  personality: string | null;
  backstory: string | null;
  mannerism: string | null;
  createdAt: string;
};
