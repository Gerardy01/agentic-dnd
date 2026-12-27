import { Response } from 'express';
import sequelize from '@/config/database';
import { ActiveGenerationReturn, CampaignCountsReturn, CampaignDataReturn, CampaignListReturn, CampaignSuccessParameter } from '@/interfaces/ICampaign';
import { ICampaignService } from '@/services/campaignService';
import { IFactionService } from '@/services/factionService';
import { IWorldService } from '@/services/worldService';
import { IClassService } from '@/services/classService';
import { IRaceService } from '@/services/raceService';
import { INpcService } from '@/services/npcService';
import { IItemService } from '@/services/itemService';
import { ISpellService } from '@/services/spellService';
import { IGenerationTrackerService } from '@/services/generationTrackerService';
import { ICampaignEditGuard } from '@/orchestration/content/campaignEditGuard';
import { LoggerService } from '@/services/loggerService';
import { sseManager } from '@/utils/sseManager';

import { CampaignModeEnum, GenerationTypeEnum } from '@/utils/enums';
import { DataNotFound } from '@/utils/exceptions';
import { WorldDataReturn, MapDataReturn, AreaDataReturn, POIDataReturn } from '@/interfaces/IWorld';
import { FactionDataReturn } from '@/interfaces/IFaction';
import { RaceDataReturn } from '@/interfaces/IRace';
import { ClassDataReturn } from '@/interfaces/IClass';
import { CampaignProgressCallback, GenerationProgressCallback } from '@/interfaces/IProgress';
import { CampaignProgressTracker, CampaignStepEnum, TOTAL_CAMPAIGN_STEPS } from '@/utils/campaignProgressTracker';

type CampaignWorldContext = Pick<WorldDataReturn, 'name' | 'description' | 'currencyName'>;

/** Everything the module branches of one generation share; successParameter is updated as modules finish. */
type CampaignGenerationContext = {
  campaign: CampaignDataReturn;
  themePrompt: string;
  language: string;
  world: WorldDataReturn;
  map: MapDataReturn;
  successParameter: CampaignSuccessParameter;
  progress: CampaignProgressTracker;
};

export interface ICampaignOrchestration {
  initiateCampaignCreation(
    name: string,
    themePrompt: string,
    language: string,
    accountId: string
  ): { processId: string };

  initiateCampaignContinuation(
    campaignId: number,
    accountId: string
  ): Promise<{ processId: string }>;

  streamProgress(processId: string, accountId: string, res: Response): boolean;

  getActiveGeneration(accountId: string): ActiveGenerationReturn | null;

  createCampaign(
    name: string,
    themePrompt: string,
    language: string,
    accountId: string,
    onProgress?: CampaignProgressCallback,
    onCampaignCreated?: (campaignId: number) => void
  ): Promise<CampaignDataReturn>;

  continueCampaign(
    campaignId: number,
    accountId: string,
    successParameter: CampaignSuccessParameter,
    onProgress?: CampaignProgressCallback
  ): Promise<CampaignDataReturn>;

  getCampaigns(accountId: string): Promise<CampaignListReturn[]>;
  getCampaignById(campaignId: number, accountId: string): Promise<CampaignListReturn>;
  getCampaignCounts(campaignId: number, accountId: string): Promise<CampaignCountsReturn>;
  deleteCampaign(campaignId: number, accountId: string): Promise<void>;
}

export class CampaignOrchestration implements ICampaignOrchestration {
  private logger = new LoggerService('CampaignOrchestration');

  constructor(
    private campaignService: ICampaignService,
    private factionService: IFactionService,
    private worldService: IWorldService,
    private classService: IClassService,
    private raceService: IRaceService,
    private npcService: INpcService,
    private itemService: IItemService,
    private spellService: ISpellService,
    private generationTrackerService: IGenerationTrackerService,
    private campaignEditGuard: ICampaignEditGuard,
  ) { }

  /**
   * Initiates campaign generation in background and registers an SSE channel.
   * Uses campaignService to generate the unique processId via ICryptProvider.
   * Only one generation may run per account.
   * @throws GenerationInProgress when the account already has a running generation
   */
  initiateCampaignCreation(
    name: string,
    themePrompt: string,
    language: string,
    accountId: string
  ): { processId: string } {
    const processId = this.campaignService.generateProcessId();

    this.generationTrackerService.start(accountId, {
      processId,
      type: GenerationTypeEnum.CREATE,
      campaignId: null,
    });
    sseManager.initChannel(processId, accountId);

    this.runGeneration(
      processId,
      accountId,
      () =>
        this.createCampaign(
          name,
          themePrompt,
          language,
          accountId,
          (update) => sseManager.emitStep(processId, update),
          (campaignId) => this.generationTrackerService.attachCampaignId(accountId, processId, campaignId)
        ),
      'Campaign creation failed'
    );

    return { processId };
  }

  /**
   * Initiates campaign generation continuation in background and registers an SSE channel.
   * The modules left to generate are derived from the DB, never from the client, so a stale page
   * cannot make the server regenerate modules that already exist.
   * @throws GenerationInProgress when the account already has a running generation
   */
  async initiateCampaignContinuation(
    campaignId: number,
    accountId: string
  ): Promise<{ processId: string }> {
    const processId = this.campaignService.generateProcessId();

    // Claim the slot before any await, so the progress below is derived while nothing else can run
    this.generationTrackerService.start(accountId, {
      processId,
      type: GenerationTypeEnum.CONTINUE,
      campaignId,
    });
    sseManager.initChannel(processId, accountId);

    let successParameter: CampaignSuccessParameter;
    try {
      const campaign = await this.campaignService.getById(campaignId, accountId);
      const worlds = await this.worldService.getWorldsByCampaignIds([campaign.id]);
      successParameter = await this.calculateSuccessParameter(campaign, worlds[0]);
    } catch (error) {
      this.generationTrackerService.finish(accountId, processId);
      sseManager.closeChannel(processId);
      throw error;
    }

    this.runGeneration(
      processId,
      accountId,
      () =>
        this.continueCampaign(
          campaignId,
          accountId,
          successParameter,
          (update) => sseManager.emitStep(processId, update)
        ),
      'Campaign continuation failed'
    );

    return { processId };
  }

  getActiveGeneration(accountId: string): ActiveGenerationReturn | null {
    return this.generationTrackerService.getActive(accountId);
  }

  /**
   * Runs a generation detached from the HTTP request, then frees the account's slot
   * (before the final event, so a client reacting to it can immediately start another one).
   */
  private runGeneration(
    processId: string,
    accountId: string,
    generate: () => Promise<CampaignDataReturn>,
    fallbackErrorMessage: string
  ): void {
    generate()
      .then((campaign) => {
        this.generationTrackerService.finish(accountId, processId);
        sseManager.emitComplete(processId, campaign);
      })
      .catch((error: unknown) => {
        this.generationTrackerService.finish(accountId, processId);
        sseManager.emitError(processId, error instanceof Error ? error.message : fallbackErrorMessage);
      });
  }

  /**
   * Connects an incoming HTTP response to the SSE stream for a campaign generation process.
   */
  streamProgress(processId: string, accountId: string, res: Response): boolean {
    return sseManager.connect(processId, accountId, res);
  }

  /**
   * Main campaign creation entry point.
   *
   * Core transaction (Steps 1-3, rolled back on failure):
   *   1. Create Campaign record
   *   2. Initialize CampaignGameState
   *   3. Create World → Map
   * Then the remaining modules run as concurrent branches (see generateModules).
   */
  async createCampaign(
    name: string,
    themePrompt: string,
    language: string,
    accountId: string,
    onProgress?: CampaignProgressCallback,
    onCampaignCreated?: (campaignId: number) => void
  ): Promise<CampaignDataReturn> {
    this.logger.info(`Starting campaign creation for: "${name}"`);
    this.logger.info(`Theme Prompt: "${themePrompt}"`);
    this.logger.info(`Language: "${language}"`);

    const progress = new CampaignProgressTracker(onProgress);
    const successParameter: CampaignSuccessParameter = {
      world: false,
      factions: false,
      areas: false,
      pois: false,
      classes: false,
      races: false,
      npcs: false,
      items: false,
      spells: false,
    };

    // --- Core Transaction (Campaign, GameState, World & Map) ---
    const transaction = await sequelize.transaction();
    let campaign: CampaignDataReturn;
    let world: WorldDataReturn;
    let map: MapDataReturn;

    try {
      // --- Step 1: Create Campaign ---
      this.startStep(progress, CampaignStepEnum.CAMPAIGN, 'Creating campaign DB record...');
      campaign = await this.campaignService.create({ name, themePrompt, language }, accountId, transaction);
      progress.completeStep(CampaignStepEnum.CAMPAIGN);
      this.logger.success(`Campaign record created with ID: ${campaign.id}`);

      // --- Step 2: Initialize CampaignGameState ---
      this.startStep(progress, CampaignStepEnum.GAME_STATE, 'Initializing Campaign Game State...');
      await this.campaignService.createGameState(
        {
          campaignId: campaign.id,
          mode: CampaignModeEnum.NARRATIVE,
          partyLevel: 1,
          shortRestCount: 2,
          inGameTime: null,
          inGameWeather: null,
          currentPoiId: null,
          chapterSummary: null,
          position: null,
        },
        transaction
      );
      progress.completeStep(CampaignStepEnum.GAME_STATE);
      this.logger.success('Campaign Game State initialized');

      // --- Step 3: Create World → Map (AI-generated) ---
      this.startStep(progress, CampaignStepEnum.WORLD, 'Generating World & Map via AI...');
      world = await this.worldService.generateWorld(
        { campaignName: name, themePrompt, language },
        campaign.id,
        transaction
      );

      map = await this.worldService.generateMap(
        {
          themePrompt,
          language,
          world: { name: world.name, description: world.description, currencyName: world.currencyName },
        },
        world.id,
        transaction
      );
      this.logger.success(`World and Map created (World ID: ${world.id}, Map ID: ${map.id})`);

      await transaction.commit();
      progress.completeStep(CampaignStepEnum.WORLD);
      successParameter.world = true;
      onCampaignCreated?.(campaign.id);
      this.logger.success('Core campaign, game state, and world committed successfully');
    } catch (error) {
      await transaction.rollback();
      this.logger.error('Core campaign creation failed. Transaction rolled back.', error);
      throw error;
    }

    await this.generateModules({ campaign, themePrompt, language, world, map, successParameter, progress });

    return this.buildCampaignResponse(campaign, successParameter);
  }

  /**
   * Continues campaign generation for modules that failed or were left off.
   * Modules already generated are loaded from the DB; the others run through the same branches as creation.
   */
  async continueCampaign(
    campaignId: number,
    accountId: string,
    successParameter: CampaignSuccessParameter,
    onProgress?: CampaignProgressCallback
  ): Promise<CampaignDataReturn> {
    const campaign = await this.campaignService.getById(campaignId, accountId);
    if (!campaign) {
      throw new DataNotFound('Campaign not found');
    }

    const name = campaign.name;
    const themePrompt = campaign.themePrompt || '';
    const language = campaign.language || 'en';

    this.logger.info(`Continuing campaign creation for ID ${campaignId}: "${name}"`);
    this.logger.info(`Current success parameters: ${JSON.stringify(successParameter)}`);

    const progress = new CampaignProgressTracker(onProgress);
    const currentSuccessParameter: CampaignSuccessParameter = { ...successParameter };
    progress.completeStep(CampaignStepEnum.CAMPAIGN);
    progress.completeStep(CampaignStepEnum.GAME_STATE);

    // --- Ensure World & Map exist via Service ---
    let world = await this.worldService.getWorldByCampaignId(campaignId);
    if (!world) {
      this.logger.info('World not found in DB, generating World via AI...');
      this.startStep(progress, CampaignStepEnum.WORLD, 'Generating World & Map via AI...');
      world = await this.worldService.generateWorld(
        { campaignName: name, themePrompt, language },
        campaign.id
      );
    }

    let map = await this.worldService.getMapByWorldId(world.id);
    if (!map) {
      this.logger.info('Map not found in DB, generating Map via AI...');
      map = await this.worldService.generateMap(
        {
          themePrompt,
          language,
          world: { name: world.name, description: world.description, currencyName: world.currencyName },
        },
        world.id
      );
    }
    progress.completeStep(CampaignStepEnum.WORLD);
    currentSuccessParameter.world = true;

    await this.generateModules({
      campaign,
      themePrompt,
      language,
      world,
      map,
      successParameter: currentSuccessParameter,
      progress,
    });

    return this.buildCampaignResponse(campaign, currentSuccessParameter);
  }

  private async generateModules(ctx: CampaignGenerationContext): Promise<void> {
    const geographyBranch = this.runGeographyBranch(ctx);
    const raceBranch = this.runRaceModule(ctx);
    const npcBranch = Promise.all([geographyBranch, raceBranch]).then(([pois, races]) =>
      this.runNpcModule(ctx, pois, races)
    );

    // The world map only needs the areas and POIs, so it is drawn while the rest is still generating.
    // Only when this run generates the POIs: continuing an older campaign whose places already exist does not chart it.
    const isGeneratingPois = !ctx.successParameter.pois;
    const chartBranch = geographyBranch.then((pois) => (pois && isGeneratingPois ? this.runChartModule(ctx) : undefined));

    await Promise.all([npcBranch, chartBranch, this.runClassAndSpellBranch(ctx), this.runItemModule(ctx)]);
  }

  /** Factions → areas → sub-areas → POIs. Returns the starting POIs, or null when a module of the chain failed. */
  private async runGeographyBranch(ctx: CampaignGenerationContext): Promise<POIDataReturn[] | null> {
    const factions = await this.runFactionModule(ctx);
    if (!factions) return null;

    const startingLeafAreas = await this.runAreaModule(ctx, factions);
    if (!startingLeafAreas) return null;

    return await this.runPoiModule(ctx, startingLeafAreas);
  }

  /** Classes → spells. Spells are only learned by classes, so they wait for the class module. */
  private async runClassAndSpellBranch(ctx: CampaignGenerationContext): Promise<void> {
    const classes = await this.runClassModule(ctx);
    if (!classes) return;

    await this.runSpellModule(ctx, classes);
  }

  // --- Step 4: Factions ---
  private async runFactionModule(ctx: CampaignGenerationContext): Promise<FactionDataReturn[] | null> {
    try {
      if (ctx.successParameter.factions) {
        const factions = await this.factionService.getByCampaignId(ctx.campaign.id);
        ctx.progress.completeStep(CampaignStepEnum.FACTIONS);
        this.logger.info(`Loaded ${factions.length} existing factions from service`);
        return factions;
      }

      const factionProgress = this.startStep(
        ctx.progress,
        CampaignStepEnum.FACTIONS,
        'Generating Factions via AI...'
      );
      const factions = await this.factionService.generateFactions(
        {
          themePrompt: ctx.themePrompt,
          language: ctx.language,
          world: this.toWorldContext(ctx.world),
          map: { descriptiveOverview: ctx.map.descriptiveOverview },
        },
        ctx.campaign.id,
        factionProgress
      );
      ctx.successParameter.factions = true;
      ctx.progress.completeStep(CampaignStepEnum.FACTIONS);
      this.logger.success(`Successfully generated and saved ${factions.length} factions`);
      return factions;
    } catch (error) {
      this.logger.error('Failed to generate factions:', error);
      return null;
    }
  }

  // --- Step 5 & 6: Areas & Sub-Areas ---
  /** Returns the starting leaf areas that will host POIs, or null when the areas failed. */
  private async runAreaModule(
    ctx: CampaignGenerationContext,
    factions: FactionDataReturn[]
  ): Promise<AreaDataReturn[] | null> {
    try {
      if (ctx.successParameter.areas) {
        const existingAreas = await this.worldService.getAreasByMapId(ctx.map.id);
        const leafAreas = this.getLeafAreasDeepestFirst(existingAreas);
        ctx.progress.completeStep(CampaignStepEnum.AREAS);
        ctx.progress.completeStep(CampaignStepEnum.SUB_AREAS);
        this.logger.info(`Loaded ${existingAreas.length} existing areas from service; ${leafAreas.length} leaves`);
        return leafAreas.slice(0, 1);
      }

      const areaProgress = this.startStep(
        ctx.progress,
        CampaignStepEnum.AREAS,
        'Generating Areas via AI (Brief tree + Detail loop)...'
      );
      const areas = await this.worldService.generateAreas(
        {
          themePrompt: ctx.themePrompt,
          language: ctx.language,
          world: this.toWorldContext(ctx.world),
          map: { descriptiveOverview: ctx.map.descriptiveOverview },
          factions: factions.map((f) => ({
            id: f.id,
            name: f.name,
            description: f.description,
            reputation: f.reputation,
            influence: f.influence,
          })),
        },
        ctx.campaign.id,
        ctx.map.id,
        areaProgress
      );
      ctx.progress.completeStep(CampaignStepEnum.AREAS);
      this.logger.success(`Successfully generated and saved ${areas.length} areas`);

      // Leaf areas sorted deepest first (most specific = best starting candidate)
      const leafAreas = this.getLeafAreasDeepestFirst(areas);
      this.logger.info(`Identified ${leafAreas.length} leaf area(s); using 1 as starting area`);

      // Compact area tree string for sub-area context
      const fullAreaTreeContext = JSON.stringify(
        areas.map((a) => ({ id: a.id, name: a.name, levelType: a.levelType, parentAreaId: a.parentAreaId, depth: a.depth })),
        null,
        2
      );

      // --- Step 6: Generate Sub-Areas for the 1 starting leaf only ---
      // We only subdivide the single starting area — the AI DM generates more during gameplay.
      const subAreaProgress = this.startStep(
        ctx.progress,
        CampaignStepEnum.SUB_AREAS,
        'Generating Sub-Areas via AI (starting area only)...'
      );
      const startingLeaf = leafAreas.slice(0, 1);
      let startingLeafAreas: AreaDataReturn[];
      try {
        startingLeafAreas = await this.worldService.generateSubAreas(
          {
            themePrompt: ctx.themePrompt,
            language: ctx.language,
            world: this.toWorldContext(ctx.world),
            map: { descriptiveOverview: ctx.map.descriptiveOverview },
            fullAreaTreeContext,
          },
          ctx.campaign.id,
          ctx.map.id,
          startingLeaf,
          subAreaProgress
        );
        this.logger.success(`Sub-area pass complete — ${startingLeafAreas.length} starting leaf area(s)`);
      } catch (subAreaErr) {
        this.logger.warn('Failed to generate sub-areas, falling back to top-level leaf area:', subAreaErr);
        startingLeafAreas = startingLeaf;
      }

      ctx.progress.completeStep(CampaignStepEnum.SUB_AREAS);
      ctx.successParameter.areas = true;
      return startingLeafAreas;
    } catch (error) {
      this.logger.error('Failed to generate areas:', error);
      return null;
    }
  }

  // --- Step 7: POIs for the starting areas only (max 2 areas × 2-3 POIs) ---
  // More POIs/areas will be generated by the AI DM during gameplay.
  private async runPoiModule(
    ctx: CampaignGenerationContext,
    startingLeafAreas: AreaDataReturn[]
  ): Promise<POIDataReturn[] | null> {
    const areasForPOIs = startingLeafAreas.slice(0, 2);

    try {
      if (ctx.successParameter.pois) {
        const pois = await this.worldService.getPOIsByAreaIds(areasForPOIs.map((a) => a.id));
        ctx.progress.completeStep(CampaignStepEnum.POIS);
        this.logger.info(`Loaded ${pois.length} existing POIs from service`);
        return pois;
      }

      if (areasForPOIs.length === 0) {
        this.logger.warn('No leaf areas available, skipping POI generation');
        return null;
      }

      const poiProgress = this.startStep(
        ctx.progress,
        CampaignStepEnum.POIS,
        'Generating POIs via AI (starting areas only)...'
      );
      const pois = await this.worldService.generatePOIs(
        {
          themePrompt: ctx.themePrompt,
          language: ctx.language,
          world: this.toWorldContext(ctx.world),
          map: { descriptiveOverview: ctx.map.descriptiveOverview },
        },
        ctx.campaign.id,
        areasForPOIs,
        poiProgress
      );
      ctx.successParameter.pois = true;
      ctx.progress.completeStep(CampaignStepEnum.POIS);
      this.logger.success(`Successfully generated and saved ${pois.length} starting POIs`);
      return pois;
    } catch (error) {
      this.logger.error('Failed to generate POIs:', error);
      return null;
    }
  }

  // --- After the POIs: world map positions ---
  /** One cartographer call. Optional: without it the campaign simply has no drawn world map. */
  private async runChartModule(ctx: CampaignGenerationContext): Promise<void> {
    try {
      const map = await this.worldService.getMapByWorldId(ctx.world.id);
      if (!map || map.widthKm !== null) return;

      await sequelize.transaction(async (transaction) =>
        this.worldService.chartWorldMap({ mapId: map.id, mapOverview: map.descriptiveOverview }, transaction)
      );
    } catch (error) {
      this.logger.error('Failed to chart the world map (the campaign has no drawn map):', error);
    }
  }

  // --- Step 8: Classes ---
  private async runClassModule(ctx: CampaignGenerationContext): Promise<ClassDataReturn[] | null> {
    try {
      if (ctx.successParameter.classes) {
        const classes = await this.classService.getByCampaignId(ctx.campaign.id);
        ctx.progress.completeStep(CampaignStepEnum.CLASSES);
        this.logger.info(`Loaded ${classes.length} existing classes from service`);
        return classes;
      }

      const classProgress = this.startStep(
        ctx.progress,
        CampaignStepEnum.CLASSES,
        'Generating Classes via AI (Brief list + Detail loop)...'
      );
      const classes = await this.classService.generateClasses(
        {
          themePrompt: ctx.themePrompt,
          language: ctx.language,
          world: this.toWorldContext(ctx.world),
        },
        ctx.campaign.id,
        classProgress
      );
      ctx.successParameter.classes = true;
      ctx.progress.completeStep(CampaignStepEnum.CLASSES);
      this.logger.success(`Successfully generated and saved ${classes.length} classes`);
      return classes;
    } catch (error) {
      this.logger.error('Failed to generate classes:', error);
      return null;
    }
  }

  // --- Step 9: Races ---
  private async runRaceModule(ctx: CampaignGenerationContext): Promise<RaceDataReturn[] | null> {
    try {
      if (ctx.successParameter.races) {
        const races = await this.raceService.getByCampaignId(ctx.campaign.id);
        ctx.progress.completeStep(CampaignStepEnum.RACES);
        this.logger.info(`Loaded ${races.length} existing races from service`);
        return races;
      }

      const raceProgress = this.startStep(
        ctx.progress,
        CampaignStepEnum.RACES,
        'Generating Races via AI (Brief list + Detail loop)...'
      );
      const races = await this.raceService.generateRaces(
        {
          themePrompt: ctx.themePrompt,
          language: ctx.language,
          world: this.toWorldContext(ctx.world),
        },
        ctx.campaign.id,
        raceProgress
      );
      ctx.successParameter.races = true;
      ctx.progress.completeStep(CampaignStepEnum.RACES);
      this.logger.success(`Successfully generated and saved ${races.length} races`);
      return races;
    } catch (error) {
      this.logger.error('Failed to generate races:', error);
      return null;
    }
  }

  // --- Step 10: NPCs (need both the races and the starting POIs) ---
  private async runNpcModule(
    ctx: CampaignGenerationContext,
    pois: POIDataReturn[] | null,
    races: RaceDataReturn[] | null
  ): Promise<void> {
    if (ctx.successParameter.npcs) {
      ctx.progress.completeStep(CampaignStepEnum.NPCS);
      this.logger.info('NPCs already generated, skipping');
      return;
    }

    if (!pois || !races) {
      this.logger.warn('Skipping NPC generation: the POIs or races it depends on are not available');
      return;
    }

    try {
      const npcProgress = this.startStep(
        ctx.progress,
        CampaignStepEnum.NPCS,
        'Generating NPCs via AI (Brief list + Detail loop)...'
      );
      const generatedNpcs = await this.npcService.generateNpcs(
        {
          themePrompt: ctx.themePrompt,
          language: ctx.language,
          world: this.toWorldContext(ctx.world),
          races: races.map((r) => ({
            id: r.id,
            name: r.name,
            description: r.description,
          })),
          pois: pois.map((p) => ({
            id: p.id,
            name: p.name,
            description: p.description,
            map: p.map,
          })),
        },
        ctx.campaign.id,
        npcProgress
      );
      this.logger.success(`Successfully generated and saved ${generatedNpcs.length} NPCs`);

      if (pois.length > 0 && generatedNpcs.length > 0) {
        ctx.progress.reportStep(CampaignStepEnum.NPCS, 'Assigning NPCs to Points of Interest...');
        const validPoiIds = new Set(pois.map((p) => p.id));
        const validLinks = generatedNpcs
          .filter((item) => validPoiIds.has(item.poiId))
          .map((item) => ({
            npcId: item.npc.id,
            poiId: item.poiId,
            position: JSON.stringify(item.position),
          }));

        if (validLinks.length > 0) {
          await this.worldService.linkNpcsToPOIs(validLinks);
          this.logger.success(`Successfully assigned ${validLinks.length} NPCs to their POIs`);
        }
      }

      ctx.successParameter.npcs = true;
      ctx.progress.completeStep(CampaignStepEnum.NPCS);
    } catch (error) {
      this.logger.error('Failed to generate NPCs:', error);
    }
  }

  // --- Step 11: Items ---
  private async runItemModule(ctx: CampaignGenerationContext): Promise<void> {
    if (ctx.successParameter.items) {
      ctx.progress.completeStep(CampaignStepEnum.ITEMS);
      this.logger.info('Items already generated, skipping');
      return;
    }

    try {
      const itemProgress = this.startStep(
        ctx.progress,
        CampaignStepEnum.ITEMS,
        'Generating Items via AI (Brief list + Detail loop)...'
      );
      const items = await this.itemService.generateItems(
        {
          themePrompt: ctx.themePrompt,
          language: ctx.language,
          world: this.toWorldContext(ctx.world),
        },
        ctx.campaign.id,
        itemProgress
      );
      ctx.successParameter.items = true;
      ctx.progress.completeStep(CampaignStepEnum.ITEMS);
      this.logger.success(`Successfully generated and saved ${items.length} items`);
    } catch (error) {
      this.logger.error('Failed to generate items:', error);
    }
  }

  // --- Step 12: Spells (brief → detail per batch, then assigned to the classes that can learn them) ---
  private async runSpellModule(ctx: CampaignGenerationContext, classes: ClassDataReturn[]): Promise<void> {
    if (ctx.successParameter.spells) {
      ctx.progress.completeStep(CampaignStepEnum.SPELLS);
      this.logger.info('Spells already generated, skipping');
      return;
    }

    try {
      const spellProgress = this.startStep(
        ctx.progress,
        CampaignStepEnum.SPELLS,
        'Generating Spells via AI (Brief list + Detail loop)...'
      );
      const spellcasterClasses = this.classService.getSpellcasterClasses(classes);
      if (spellcasterClasses.length === 0) {
        this.logger.info('No spellcasting classes found, skipping spell generation');
      } else {
        // Spells and their class_spells links are saved together so a failed link never leaves orphan spells
        const spellTransaction = await sequelize.transaction();
        try {
          const generatedSpells = await this.spellService.generateSpells(
            {
              themePrompt: ctx.themePrompt,
              language: ctx.language,
              world: this.toWorldContext(ctx.world),
              classes: spellcasterClasses,
            },
            ctx.campaign.id,
            spellProgress,
            spellTransaction
          );

          const classSpellLinks = generatedSpells.flatMap(({ spell, classIds }) =>
            classIds.map((classId) => ({ classId, spellId: spell.id }))
          );
          await this.classService.linkSpellsToClasses(classSpellLinks, spellTransaction);

          await spellTransaction.commit();
          this.logger.success(
            `Successfully generated ${generatedSpells.length} spells and linked them to classes (${classSpellLinks.length} class_spells records)`
          );
        } catch (spellError) {
          await spellTransaction.rollback();
          throw spellError;
        }
      }
      ctx.successParameter.spells = true;
      ctx.progress.completeStep(CampaignStepEnum.SPELLS);
    } catch (error) {
      this.logger.error('Failed to generate spells:', error);
    }
  }

  /** Leaf areas (referenced as parentAreaId by no other area), deepest first. */
  private getLeafAreasDeepestFirst(areas: AreaDataReturn[]): AreaDataReturn[] {
    const parentIds = new Set(areas.map((a) => a.parentAreaId).filter((id): id is number => id !== null));

    return areas
      .filter((a) => !parentIds.has(a.id))
      .sort((a, b) => b.depth - a.depth);
  }

  private toWorldContext(world: WorldDataReturn): CampaignWorldContext {
    return {
      name: world.name,
      description: world.description,
      currencyName: world.currencyName,
    };
  }

  /** Logs the start of a main step and announces it to the progress tracker. */
  private startStep(
    progress: CampaignProgressTracker,
    step: CampaignStepEnum,
    message: string
  ): GenerationProgressCallback {
    this.logger.step(`${step}/${TOTAL_CAMPAIGN_STEPS}`, message);

    return progress.startStep(step, message);
  }

  private buildCampaignResponse(
    campaign: CampaignDataReturn,
    successParameter: CampaignSuccessParameter
  ): CampaignDataReturn {
    this.logger.info(
      `Campaign creation finished for campaign ID: ${campaign.id}. Summary: ${JSON.stringify(successParameter)}`
    );
    return {
      ...campaign,
      successParameter,
    };
  }

  async getCampaigns(accountId: string): Promise<CampaignListReturn[]> {
    const campaigns = await this.campaignService.getCampaigns(accountId);
    if (campaigns.length === 0) {
      return [];
    }

    const campaignIds = campaigns.map((c) => c.id);
    const [worlds, activeCampaignIds] = await Promise.all([
      this.worldService.getWorldsByCampaignIds(campaignIds),
      this.campaignService.getActiveCampaignIds(campaignIds),
    ]);
    const worldMap = new Map<number, string | null>();
    for (const world of worlds) {
      worldMap.set(world.campaignId, world.description);
    }

    return campaigns.map((campaign) => ({
      id: campaign.id,
      accountId: campaign.accountId,
      name: campaign.name,
      themePrompt: campaign.themePrompt,
      language: campaign.language,
      worldDescription: worldMap.get(campaign.id) ?? null,
      isActive: activeCampaignIds.has(campaign.id),
      createdAt: campaign.createdAt,
    }));
  }

  /**
   * Counts of every generated module of a campaign, without loading the modules themselves.
   */
  async getCampaignCounts(campaignId: number, accountId: string): Promise<CampaignCountsReturn> {
    // Validate campaign exists and belongs to the authenticated user
    await this.campaignService.getById(campaignId, accountId);

    const [worldCounts, factions, classes, races, npcs, items, spells] = await Promise.all([
      this.worldService.countAreasAndPOIsByCampaignId(campaignId),
      this.factionService.countByCampaignId(campaignId),
      this.classService.countByCampaignId(campaignId),
      this.raceService.countByCampaignId(campaignId),
      this.npcService.countByCampaignId(campaignId),
      this.itemService.countByCampaignId(campaignId),
      this.spellService.countByCampaignId(campaignId),
    ]);

    return {
      areas: worldCounts.areas,
      pois: worldCounts.pois,
      factions,
      classes,
      races,
      npcs,
      items,
      spells,
    };
  }

  async getCampaignById(campaignId: number, accountId: string): Promise<CampaignListReturn> {
    const campaign = await this.campaignService.getById(campaignId, accountId);
    const worlds = await this.worldService.getWorldsByCampaignIds([campaign.id]);
    const world = worlds[0];

    // Calculate success parameters
    const successParameter = await this.calculateSuccessParameter(campaign, world);
    const activeCampaignIds = await this.campaignService.getActiveCampaignIds([campaign.id]);

    return {
      id: campaign.id,
      accountId: campaign.accountId,
      name: campaign.name,
      themePrompt: campaign.themePrompt,
      language: campaign.language,
      worldDescription: world?.description ?? null,
      isActive: activeCampaignIds.has(campaign.id),
      createdAt: campaign.createdAt,
      successParameter,
      isEditable: await this.campaignEditGuard.isEditable(campaign.id, accountId),
    };
  }

  /**
   * Calculate which campaign modules have been successfully generated
   */
  private async calculateSuccessParameter(
    campaign: CampaignDataReturn,
    world?: { id: number } | null
  ): Promise<CampaignSuccessParameter> {
    const campaignId = campaign.id;
    const successParameter: CampaignSuccessParameter = {
      world: false,
      factions: false,
      areas: false,
      pois: false,
      classes: false,
      races: false,
      npcs: false,
      items: false,
      spells: false,
    };

    // A copy of a blueprint is complete: a module its author left empty must not block Start or be generated
    if (campaign.sourceBlueprintId !== null) {
      return Object.fromEntries(Object.keys(successParameter).map((key) => [key, true])) as CampaignSuccessParameter;
    }

    // Check world & map
    if (world) {
      try {
        const map = await this.worldService.getMapByWorldId(world.id);
        successParameter.world = !!map;
      } catch {
        successParameter.world = false;
      }
    }

    // Check factions
    try {
      const factions = await this.factionService.getByCampaignId(campaignId);
      successParameter.factions = factions.length > 0;
    } catch {
      successParameter.factions = false;
    }

    // Check areas
    if (world) {
      try {
        const map = await this.worldService.getMapByWorldId(world.id);
        if (map) {
          const areas = await this.worldService.getAreasByMapId(map.id);
          successParameter.areas = areas.length > 0;

          // Check POIs
          if (areas.length > 0) {
            const areaIds = areas.map((a) => a.id);
            const pois = await this.worldService.getPOIsByAreaIds(areaIds);
            successParameter.pois = pois.length > 0;
          }
        }
      } catch {
        successParameter.areas = false;
        successParameter.pois = false;
      }
    }

    // Check classes
    let classes: ClassDataReturn[] = [];
    try {
      classes = await this.classService.getByCampaignId(campaignId);
      successParameter.classes = classes.length > 0;
    } catch {
      successParameter.classes = false;
    }

    // Check races
    try {
      const races = await this.raceService.getByCampaignId(campaignId);
      successParameter.races = races.length > 0;
    } catch {
      successParameter.races = false;
    }

    // Check NPCs
    try {
      const npcs = await this.npcService.getByCampaignId(campaignId);
      successParameter.npcs = npcs.length > 0;
    } catch {
      successParameter.npcs = false;
    }

    // Check items
    try {
      const items = await this.itemService.getByCampaignId(campaignId);
      successParameter.items = items.length > 0;
    } catch {
      successParameter.items = false;
    }

    // Check spells (nothing to generate when no class can cast spells)
    if (successParameter.classes) {
      try {
        const spells = await this.spellService.getByCampaignId(campaignId);
        successParameter.spells = spells.length > 0 || this.classService.getSpellcasterClasses(classes).length === 0;
      } catch {
        successParameter.spells = false;
      }
    }

    return successParameter;
  }

  /**
   * Delete a campaign with name confirmation
   */
  async deleteCampaign(campaignId: number, accountId: string): Promise<void> {
    this.logger.info(`Deleting campaign ID: ${campaignId} for account: ${accountId}`);
    await this.campaignService.deleteCampaign(campaignId, accountId);
    this.logger.success(`Campaign ID: ${campaignId} successfully deleted`);
  }
}
