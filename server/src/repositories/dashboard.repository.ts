import { col, fn, Op, where } from 'sequelize';

// models
import { CampaignGameState, Chapter, Character, Class, Combat, Conversation, POI, Quest, Race, SkillCheck } from '@/models';

// interfaces
import { CampaignActivity, DashboardTotalsReturn } from '@/interfaces/IDashboard';

// utils
import { CombatOutcomeEnum, ConversationRoleEnum, QuestStatusEnum } from '@/utils/enums';

export type NamedRow = { id: number; name: string };

export interface IDashboardRepository {
  findGameStates(campaignIds: number[]): Promise<CampaignGameState[]>;
  /** Oldest first, so the first one of a campaign is the one being played */
  findCharacters(campaignIds: number[]): Promise<Character[]>;
  findChapters(chapterIds: number[]): Promise<Chapter[]>;
  findPoiNames(poiIds: number[]): Promise<NamedRow[]>;
  findRaceNames(raceIds: number[]): Promise<NamedRow[]>;
  findClassNames(classIds: number[]): Promise<NamedRow[]>;
  findActivity(campaignIds: number[]): Promise<CampaignActivity[]>;
  findCampaignIdsWithOpenCheck(campaignIds: number[]): Promise<number[]>;
  findCampaignIdsInCombat(campaignIds: number[]): Promise<number[]>;
  findQuestsInProgress(campaignId: number, limit: number): Promise<NamedRow[]>;
  findLastNarration(campaignId: number): Promise<string | null>;
  countTotals(campaignIds: number[]): Promise<Omit<DashboardTotalsReturn, 'turns'>>;
}

/** Reads across all campaigns of a player at once, so the home page does not query campaign by campaign. */
export class DashboardRepository implements IDashboardRepository {
  async findGameStates(campaignIds: number[]): Promise<CampaignGameState[]> {
    return await CampaignGameState.findAll({ where: { campaign_id: { [Op.in]: campaignIds } } });
  }

  async findCharacters(campaignIds: number[]): Promise<Character[]> {
    return await Character.findAll({
      attributes: ['id', 'campaign_id', 'name', 'level', 'race_id', 'class_id', 'hp', 'max_hp'],
      where: { campaign_id: { [Op.in]: campaignIds } },
      order: [['created_at', 'ASC']],
    });
  }

  async findChapters(chapterIds: number[]): Promise<Chapter[]> {
    return await Chapter.findAll({
      attributes: ['id', 'chapter_number', 'title'],
      where: { id: { [Op.in]: chapterIds } },
    });
  }

  async findPoiNames(poiIds: number[]): Promise<NamedRow[]> {
    return await POI.findAll({ attributes: ['id', 'name'], where: { id: { [Op.in]: poiIds } } });
  }

  async findRaceNames(raceIds: number[]): Promise<NamedRow[]> {
    return await Race.findAll({ attributes: ['id', 'name'], where: { id: { [Op.in]: raceIds } } });
  }

  async findClassNames(classIds: number[]): Promise<NamedRow[]> {
    return await Class.findAll({ attributes: ['id', 'name'], where: { id: { [Op.in]: classIds } } });
  }

  async findActivity(campaignIds: number[]): Promise<CampaignActivity[]> {
    const rows = (await Conversation.findAll({
      attributes: [
        'campaign_id',
        [fn('MAX', col('created_at')), 'last_played_at'],
        [fn('COUNT', fn('NULLIF', col('role'), ConversationRoleEnum.ASSISTANT)), 'turns'],
      ],
      where: { campaign_id: { [Op.in]: campaignIds } },
      group: ['campaign_id'],
      raw: true,
    })) as unknown as { campaign_id: number; last_played_at: Date; turns: string }[];

    return rows.map((row) => ({
      campaignId: row.campaign_id,
      lastPlayedAt: row.last_played_at,
      turns: Number(row.turns),
    }));
  }

  async findCampaignIdsWithOpenCheck(campaignIds: number[]): Promise<number[]> {
    const checks = await SkillCheck.findAll({
      attributes: ['campaign_id'],
      where: { campaign_id: { [Op.in]: campaignIds }, resolved_turn_number: null },
    });
    return checks.map((check) => check.campaign_id);
  }

  async findCampaignIdsInCombat(campaignIds: number[]): Promise<number[]> {
    const combats = await Combat.findAll({
      attributes: ['campaign_id'],
      where: { campaign_id: { [Op.in]: campaignIds }, resolved_turn_number: null },
    });
    return combats.map((combat) => combat.campaign_id);
  }

  async findQuestsInProgress(campaignId: number, limit: number): Promise<NamedRow[]> {
    return await Quest.findAll({
      attributes: ['id', 'name'],
      where: { campaign_id: campaignId, status: QuestStatusEnum.IN_PROGRESS },
      order: [['updated_at', 'DESC']],
      limit,
    });
  }

  async findLastNarration(campaignId: number): Promise<string | null> {
    const message = await Conversation.findOne({
      attributes: ['content'],
      where: { campaign_id: campaignId, role: ConversationRoleEnum.ASSISTANT },
      order: [
        ['turn_number', 'DESC'],
        ['id', 'DESC'],
      ],
    });
    return message?.content ?? null;
  }

  async countTotals(campaignIds: number[]): Promise<Omit<DashboardTotalsReturn, 'turns'>> {
    const ofPlayer = { campaign_id: { [Op.in]: campaignIds } };
    const [chapters, questsCompleted, battlesWon, naturalTwenties] = await Promise.all([
      Chapter.count({ where: ofPlayer }),
      Quest.count({ where: { ...ofPlayer, status: QuestStatusEnum.COMPLETE } }),
      Combat.count({ where: { ...ofPlayer, outcome: CombatOutcomeEnum.VICTORY } }),
      SkillCheck.count({
        where: { [Op.and]: [ofPlayer, where(fn('jsonb_extract_path_text', col('result'), 'kept'), '20')] },
      }),
    ]);

    return { chapters, questsCompleted, battlesWon, naturalTwenties };
  }
}
