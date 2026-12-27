import { axiosPrivate } from '@/config/axiosConfig';
import { catchFetchError } from '@/utils/utility';
import type { FetchResponse, ErrorResponse } from '@/models/globalInterfaces';
import type { CharacterDataReturn, CreateCharacterDTO } from '@/models/characterInterfaces';

export class CharacterApi {
  async getCharacters(campaignId: number): Promise<[undefined, CharacterDataReturn[]] | [ErrorResponse]> {
    const [error, res] = await catchFetchError(
      axiosPrivate.get<FetchResponse<CharacterDataReturn[]>>(`/character/campaign/${campaignId}`)
    );

    if (error) return [error];
    return [undefined, res.data.data];
  }

  async createCharacter(
    campaignId: number,
    data: CreateCharacterDTO
  ): Promise<[undefined, CharacterDataReturn] | [ErrorResponse]> {
    const [error, res] = await catchFetchError(
      axiosPrivate.post<FetchResponse<CharacterDataReturn>>(`/character/campaign/${campaignId}`, data)
    );

    if (error) return [error];
    return [undefined, res.data.data];
  }

  /** `description`: the player's idea of the character; the AI follows it when given */
  async generateRandomCharacter(
    campaignId: number,
    description?: string
  ): Promise<[undefined, CreateCharacterDTO] | [ErrorResponse]> {
    const [error, res] = await catchFetchError(
      axiosPrivate.post<FetchResponse<CreateCharacterDTO>>(`/character/campaign/${campaignId}/random`, {
        description: description?.trim() || undefined,
      })
    );

    if (error) return [error];
    return [undefined, res.data.data];
  }
}
