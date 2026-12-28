// repositories
import { IDashboardRepository, NamedRow } from '@/repositories/dashboard.repository';

// interfaces
import { CampaignDataReturn } from '@/interfaces/ICampaign';
import { DashboardCampaignReturn, DashboardReturn } from '@/interfaces/IDashboard';

// utils
import { DashboardWaitingEnum, GameStatusEnum } from '@/utils/enums';

const MAX_QUESTS = 3;
const MAX_LAST_WORDS = 380;

export interface IDashboardService {
  getOverview(campaigns: CampaignDataReturn[], worldDescriptions: Map<number, string | null>): Promise<DashboardReturn>;
}

const definedIds = (ids: (number | null)[]): number[] => [...new Set(ids.filter((id): id is number => id !== null))];
const toNames = (rows: NamedRow[]): Map<number, string> => new Map(rows.map((row) => [row.id, row.name]));

/** The end of a narration, in whole sentences: that is where the player left off. */
export function lastWordsOf(narration: string, limit = MAX_LAST_WORDS): string {
  const text = narration.replace(/\s+/g, ' ').trim();
  const sentences = text.match(/[^.!?…]+(?:[.!?…]+["'”’)»]*|$)\s*/g) ?? [text];

  let words = '';
  for (const sentence of sentences.reverse()) {
    if (words && words.length + sentence.length > limit) break;
    words = sentence + words;
  }

  // One endless sentence, or a language without these full stops
  return words.length > limit * 1.5 ? `…${words.slice(-limit).trim()}` : words.trim();
}

export class DashboardService implements IDashboardService {
  constructor(private dashboardRepository: IDashboardRepository) {}

  async getOverview(
    campaigns: CampaignDataReturn[],
    worldDescriptions: Map<number, string | null>
  ): Promise<DashboardReturn> {
    const repository = this.dashboardRepository;
    const campaignIds = campaigns.map((campaign) => campaign.id);

    const [states, characters, activity, checkIds, combatIds, counted] = await Promise.all([
      repository.findGameStates(campaignIds),
      repository.findCharacters(campaignIds),
      repository.findActivity(campaignIds),
      repository.findCampaignIdsWithOpenCheck(campaignIds),
      repository.findCampaignIdsInCombat(campaignIds),
      repository.countTotals(campaignIds),
    ]);
    const [chapters, pois, races, classes] = await Promise.all([
      repository.findChapters(definedIds(states.map((state) => state.current_chapter_id))),
      repository.findPoiNames(definedIds(states.map((state) => state.current_poi_id))),
      repository.findRaceNames(definedIds(characters.map((character) => character.race_id))),
      repository.findClassNames(definedIds(characters.map((character) => character.class_id))),
    ]);
    const poiNames = toNames(pois);
    const raceNames = toNames(races);
    const classNames = toNames(classes);

    const overview = campaigns.map((campaign): DashboardCampaignReturn => {
      const state = states.find((row) => row.campaign_id === campaign.id);
      const character = characters.find((row) => row.campaign_id === campaign.id);
      const chapter = chapters.find((row) => row.id === state?.current_chapter_id);
      const isStarted = state?.status === GameStatusEnum.ACTIVE && character !== undefined;

      let waitingFor: DashboardWaitingEnum | null = null;
      if (combatIds.includes(campaign.id)) waitingFor = DashboardWaitingEnum.COMBAT;
      else if (checkIds.includes(campaign.id)) waitingFor = DashboardWaitingEnum.CHECK;

      return {
        id: campaign.id,
        name: campaign.name,
        worldDescription: worldDescriptions.get(campaign.id) ?? null,
        isStarted,
        character: character
          ? {
              name: character.name,
              level: character.level,
              raceName: raceNames.get(character.race_id ?? 0) ?? null,
              className: classNames.get(character.class_id ?? 0) ?? null,
              hp: character.hp,
              maxHp: character.max_hp,
            }
          : null,
        chapter: chapter ? { number: chapter.chapter_number, title: chapter.title } : null,
        placeName: poiNames.get(state?.current_poi_id ?? 0) ?? null,
        inGameTime: state?.in_game_time ?? null,
        inGameWeather: state?.in_game_weather ?? null,
        waitingFor: isStarted ? waitingFor : null,
        lastPlayedAt: isStarted ? activity.find((row) => row.campaignId === campaign.id)?.lastPlayedAt ?? null : null,
        createdAt: campaign.createdAt,
      };
    });

    const timeOf = (date: Date | null): number => (date ? new Date(date).getTime() : 0);
    overview.sort(
      (a, b) =>
        Number(b.isStarted) - Number(a.isStarted) ||
        timeOf(b.lastPlayedAt) - timeOf(a.lastPlayedAt) ||
        timeOf(b.createdAt) - timeOf(a.createdAt)
    );

    return {
      campaigns: overview,
      resume: overview[0]?.isStarted ? await this.getResume(overview[0].id) : null,
      totals: { ...counted, turns: activity.reduce((sum, row) => sum + row.turns, 0) },
    };
  }

  private async getResume(campaignId: number): Promise<DashboardReturn['resume']> {
    const [narration, quests] = await Promise.all([
      this.dashboardRepository.findLastNarration(campaignId),
      this.dashboardRepository.findQuestsInProgress(campaignId, MAX_QUESTS),
    ]);

    return {
      lastWords: narration ? lastWordsOf(narration) : null,
      quests: quests.map((quest) => ({ id: quest.id, name: quest.name })),
    };
  }
}
