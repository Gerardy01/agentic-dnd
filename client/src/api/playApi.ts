import { axiosPrivate } from '@/config/axiosConfig';
import { catchFetchError } from '@/utils/utility';
import { QuestStatusEnum, type CombatantKindType, type EquipmentSlot, type RestType } from '@/utils/enums';
import type { CombatView } from '@/models/combatInterfaces';
import type { FetchResponse, ErrorResponse } from '@/models/globalInterfaces';
import type {
  ChapterJournalEntry,
  CharacterPanel,
  CharacterPanelChange,
  CheckCard,
  ConversationPage,
  ItemGrant,
  PlayerQuest,
  PlayScene,
  PlayState,
  TurnResult,
} from '@/models/playInterfaces';

type ApiResult<T> = Promise<[undefined, T] | [ErrorResponse]>;

const unwrap = async <T>(request: Promise<{ data: FetchResponse<T> }>): ApiResult<T> => {
  const [error, res] = await catchFetchError(request);

  if (error) return [error];
  return [undefined, res.data.data];
};

export class PlayApi {
  getState(campaignId: number): ApiResult<PlayState> {
    return unwrap(axiosPrivate.get(`/play/campaign/${campaignId}/state`));
  }

  start(campaignId: number): ApiResult<{ processId: string }> {
    return unwrap(axiosPrivate.post(`/play/campaign/${campaignId}/start`));
  }

  getChapters(campaignId: number): ApiResult<ChapterJournalEntry[]> {
    return unwrap(axiosPrivate.get(`/play/campaign/${campaignId}/chapters`));
  }

  getScene(campaignId: number): ApiResult<PlayScene> {
    return unwrap(axiosPrivate.get(`/play/campaign/${campaignId}/scene`));
  }

  getConversations(campaignId: number, beforeTurn?: number): ApiResult<ConversationPage> {
    return unwrap(axiosPrivate.get(`/play/campaign/${campaignId}/conversations`, { params: { beforeTurn } }));
  }

  takeTurn(campaignId: number, message: string): ApiResult<TurnResult> {
    return unwrap(axiosPrivate.post(`/play/campaign/${campaignId}/turn`, { message }));
  }

  getCharacterPanel(campaignId: number): ApiResult<CharacterPanel> {
    return unwrap(axiosPrivate.get(`/play/campaign/${campaignId}/character`));
  }

  equipItem(campaignId: number, inventoryId: number, slot?: EquipmentSlot): ApiResult<CharacterPanelChange> {
    return unwrap(axiosPrivate.post(`/play/campaign/${campaignId}/inventory/${inventoryId}/equip`, { slot }));
  }

  unequipItem(campaignId: number, inventoryId: number): ApiResult<CharacterPanelChange> {
    return unwrap(axiosPrivate.post(`/play/campaign/${campaignId}/inventory/${inventoryId}/unequip`));
  }

  prepareSpell(campaignId: number, spellId: number, isPrepared: boolean): ApiResult<CharacterPanelChange> {
    return unwrap(axiosPrivate.post(`/play/campaign/${campaignId}/spells/${spellId}/prepare`, { isPrepared }));
  }

  rest(campaignId: number, type: RestType, hitDice: number): ApiResult<CharacterPanelChange> {
    return unwrap(axiosPrivate.post(`/play/campaign/${campaignId}/rest`, { type, hitDice }));
  }

  getCombat(campaignId: number): ApiResult<CombatView | null> {
    return unwrap(axiosPrivate.get(`/play/campaign/${campaignId}/combat`));
  }

  startCombat(campaignId: number, targetKind: CombatantKindType, targetId: number): ApiResult<CombatView> {
    return unwrap(axiosPrivate.post(`/play/campaign/${campaignId}/combat/start`, { targetKind, targetId }));
  }

  combatAct(campaignId: number, actionId: string, targetKey?: string): ApiResult<CombatView> {
    return unwrap(axiosPrivate.post(`/play/campaign/${campaignId}/combat/act`, { actionId, targetKey }));
  }

  combatMove(campaignId: number, x: number, y: number): ApiResult<CombatView> {
    return unwrap(axiosPrivate.post(`/play/campaign/${campaignId}/combat/move`, { x, y }));
  }

  endCombatTurn(campaignId: number): ApiResult<CombatView> {
    return unwrap(axiosPrivate.post(`/play/campaign/${campaignId}/combat/end-turn`));
  }

  advanceCombat(campaignId: number): ApiResult<CombatView> {
    return unwrap(axiosPrivate.post(`/play/campaign/${campaignId}/combat/advance`));
  }

  fleeCombat(campaignId: number): ApiResult<CombatView> {
    return unwrap(axiosPrivate.post(`/play/campaign/${campaignId}/combat/flee`));
  }

  /** After the fight: the DM tells what happened next */
  resolveCombat(campaignId: number): ApiResult<TurnResult> {
    return unwrap(axiosPrivate.post(`/play/campaign/${campaignId}/combat/resolve`));
  }

  getPendingCheck(campaignId: number): ApiResult<CheckCard | null> {
    return unwrap(axiosPrivate.get(`/play/campaign/${campaignId}/checks/pending`));
  }

  rollCheck(campaignId: number, checkId: number): ApiResult<CheckCard> {
    return unwrap(axiosPrivate.post(`/play/campaign/${campaignId}/checks/${checkId}/roll`));
  }

  resolveCheck(campaignId: number, checkId: number): ApiResult<TurnResult> {
    return unwrap(axiosPrivate.post(`/play/campaign/${campaignId}/checks/${checkId}/resolve`));
  }

  getPendingGrants(campaignId: number): ApiResult<ItemGrant[]> {
    return unwrap(axiosPrivate.get(`/play/campaign/${campaignId}/grants`));
  }

  answerGrant(campaignId: number, grantId: number, isAccepted: boolean): ApiResult<ItemGrant> {
    const answer = isAccepted ? 'accept' : 'decline';
    return unwrap(axiosPrivate.post(`/play/campaign/${campaignId}/grants/${grantId}/${answer}`));
  }

  /** Every quest the player has heard of, active ones first */
  getQuests(campaignId: number): ApiResult<PlayerQuest[]> {
    return unwrap(axiosPrivate.get(`/quest/campaign/${campaignId}`));
  }

  getOfferedQuests(campaignId: number): ApiResult<PlayerQuest[]> {
    return unwrap(axiosPrivate.get(`/quest/campaign/${campaignId}`, { params: { status: QuestStatusEnum.OFFERED } }));
  }

  answerQuest(campaignId: number, questId: number, isAccepted: boolean): ApiResult<PlayerQuest> {
    const answer = isAccepted ? 'accept' : 'decline';
    return unwrap(axiosPrivate.post(`/quest/campaign/${campaignId}/${questId}/${answer}`));
  }
}
