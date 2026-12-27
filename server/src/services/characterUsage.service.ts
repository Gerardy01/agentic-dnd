// repositories
import { ICharacterRepository } from '@/repositories/character.repository';
import { ICharacterSpellRepository } from '@/repositories/characterSpell.repository';
import { IInventoryRepository } from '@/repositories/inventory.repository';

export type CharacterUsage = { raceIds: number[]; classIds: number[]; spellIds: number[]; itemIds: number[] };

/** What the characters of a campaign are made of. It can be edited, but not deleted from under them. */
export interface ICharacterUsageService {
  get(campaignId: number): Promise<CharacterUsage>;
}

const known = (id: number | null): number[] => (id === null ? [] : [id]);

export class CharacterUsageService implements ICharacterUsageService {
  constructor(
    private characterRepository: ICharacterRepository,
    private characterSpellRepository: ICharacterSpellRepository,
    private inventoryRepository: IInventoryRepository
  ) {}

  async get(campaignId: number): Promise<CharacterUsage> {
    const characters = await this.characterRepository.findAllByCampaignId(campaignId);
    const spells = await Promise.all(
      characters.map((character) => this.characterSpellRepository.findAllByCharacterIdWithSpell(character.id))
    );
    const items = await Promise.all(
      characters.map((character) => this.inventoryRepository.findAllByCharacterIdWithItem(character.id))
    );

    return {
      raceIds: characters.flatMap((character) => known(character.race_id)),
      classIds: characters.flatMap((character) => known(character.class_id)),
      spellIds: spells.flat().map((entry) => entry.spell_id),
      itemIds: items.flat().map((entry) => entry.item_id),
    };
  }
}
