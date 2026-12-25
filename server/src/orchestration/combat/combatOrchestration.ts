import { Transaction } from 'sequelize';

// config
import sequelize from '@/config/database';

// providers
import { IAIProvider } from '@/provider/aiProvider';

// services
import { ICampaignService } from '@/services/campaignService';
import { ICharacterStateService } from '@/services/characterState.service';
import { IClassService } from '@/services/classService';
import { ICombatService } from '@/services/combat.service';
import { IEquipmentService } from '@/services/equipment.service';
import { IGameStateService } from '@/services/gameState.service';
import { IMonsterService } from '@/services/monster.service';
import { INpcService } from '@/services/npcService';
import { ISceneService, PlayPoiReturn } from '@/services/scene.service';
import { ISpellbookService } from '@/services/spellbook.service';
import { ISkillCheckService } from '@/services/skillCheck.service';

// orchestration
import { ICampaignContextOrchestration } from '@/orchestration/campaignContextOrchestration';
import { decideEnemyTurn, EnemyDecision, EnemyIntentEnum } from '@/orchestration/combat/enemyBrain';

// constants
import { AbilityKey } from '@/constants/dndRules';

// interfaces
import { AbilityScores, CreatureAction } from '@/interfaces/ICommon';
import {
  Combatant,
  CombatActDTO,
  CombatEffect,
  CombatActionReturn,
  CombatEnemyRef,
  CombatMoveDTO,
  CombatReturn,
  CombatViewReturn,
  PlayerStartCombatDTO,
  StartCombatDTO,
} from '@/interfaces/ICombat';
import { Point } from '@/interfaces/IPlay';

// utils
import {
  ActionCostEnum,
  CampaignModeEnum,
  CombatantKindEnum,
  CombatantStatusEnum,
  CombatEffectKindEnum,
  CombatOutcomeEnum,
  CombatResolutionEnum,
  CombatSideEnum,
  CombatStarterEnum,
  CombatStatusEnum,
  CreatureActionCostEnum,
  CreatureActionKindEnum,
  GameStatusEnum,
  MonsterStatusEnum,
  NpcStatusEnum,
} from '@/utils/enums';
import { Conflict, NotValid } from '@/utils/exceptions';
import { abilityModifier, proficiencyBonusAt } from '@/utils/checkRules';
import { buildPlayerActions, PlayerActionPlan, PlayerCombatKit } from '@/utils/combatActions';
import {
  challengeCeilingFor,
  distanceFeet,
  MELEE_REACH_FEET,
  movementCosts,
  rollInitiative,
  stepToward,
} from '@/utils/combatRules';
import { DiceExpression, parseDice, rollDice, rollDieOf } from '@/utils/dice';
import { pointKey } from '@/utils/poiMap';

const LOG_SHOWN = 60;
const MAX_ENEMY_TURNS_PER_REQUEST = 40;
const DEFAULT_SPEED_FEET = 30;

/** One creature in the fight with what the rules need, loaded fresh for each request */
type Fighter = {
  combatant: Combatant;
  ac: number;
  hp: number;
  maxHp: number;
  stats: AbilityScores;
  saveProficiencies: AbilityKey[];
  proficiencyBonus: number;
  speedFeet: number;
  position: Point | null;
  actions: CreatureAction[];
  description: string | null;
};

type Battle = {
  campaignId: number;
  characterId: number;
  combat: CombatReturn;
  poi: PlayPoiReturn;
  fighters: Map<string, Fighter>;
  language: string;
};

export interface ICombatOrchestration {
  /** The fight that is running or waits for the DM's aftermath; null when there is none */
  getView(campaignId: number, accountId: string): Promise<CombatViewReturn | null>;
  startByPlayer(campaignId: number, accountId: string, data: PlayerStartCombatDTO): Promise<CombatViewReturn>;
  /** Called by the DM's turn, which already holds the turn lock */
  startByDm(campaignId: number, characterId: number, setting: { themePrompt: string; language: string }, data: StartCombatDTO): Promise<void>;
  act(campaignId: number, accountId: string, data: CombatActDTO): Promise<CombatViewReturn>;
  move(campaignId: number, accountId: string, data: CombatMoveDTO): Promise<CombatViewReturn>;
  /** Ends the player's turn and plays the enemies until it is the player's turn again */
  endTurn(campaignId: number, accountId: string): Promise<CombatViewReturn>;
  /** Plays the enemies when the fight is waiting on them (e.g. they won initiative) */
  advance(campaignId: number, accountId: string): Promise<CombatViewReturn>;
  flee(campaignId: number, accountId: string): Promise<CombatViewReturn>;
}

export class CombatOrchestration implements ICombatOrchestration {
  constructor(
    private campaignContext: ICampaignContextOrchestration,
    private campaignService: ICampaignService,
    private combatService: ICombatService,
    private gameStateService: IGameStateService,
    private sceneService: ISceneService,
    private characterStateService: ICharacterStateService,
    private equipmentService: IEquipmentService,
    private spellbookService: ISpellbookService,
    private classService: IClassService,
    private npcService: INpcService,
    private monsterService: IMonsterService,
    private skillCheckService: ISkillCheckService,
    private aiProvider: IAIProvider
  ) {}

  async getView(campaignId: number, accountId: string): Promise<CombatViewReturn | null> {
    const { characterId, language } = await this.requirePlayer(campaignId, accountId);
    const combat = await this.combatService.getUnresolved(campaignId);
    if (!combat) return null;

    const battle = await this.loadBattle(campaignId, characterId, combat, language);
    return await this.buildView(battle);
  }

  async startByPlayer(campaignId: number, accountId: string, data: PlayerStartCombatDTO): Promise<CombatViewReturn> {
    const context = await this.campaignContext.load(campaignId, accountId);
    const characterId = context.character.id;

    return await this.withLock(campaignId, async () => {
      if (await this.skillCheckService.getOpen(campaignId)) throw new Conflict('Roll the check before starting a fight');

      const state = await this.gameStateService.get(campaignId);
      const poi = await this.sceneService.getPoi(campaignId, this.requireCurrentPoi(state.currentPoiId));
      const layout = await this.sceneService.getLayout(poi, state.playerPosition);

      // The target, and every monster in the place: monsters join a fight that breaks out next to them
      const enemies: CombatEnemyRef[] = [{ kind: data.targetKind, refId: data.targetId }];
      for (const monster of layout.monsters) {
        const isTarget = data.targetKind === CombatantKindEnum.MONSTER && monster.instanceId === data.targetId;
        if (!isTarget && monster.status === MonsterStatusEnum.ALIVE) {
          enemies.push({ kind: CombatantKindEnum.MONSTER, refId: monster.instanceId });
        }
      }

      await this.begin(campaignId, characterId, { themePrompt: context.themePrompt, language: context.language }, {
        startedBy: CombatStarterEnum.PLAYER,
        enemies,
      });

      const combat = await this.combatService.requireActive(campaignId);
      return await this.buildView(await this.loadBattle(campaignId, characterId, combat, context.language));
    });
  }

  async startByDm(
    campaignId: number,
    characterId: number,
    setting: { themePrompt: string; language: string },
    data: StartCombatDTO
  ): Promise<void> {
    await this.begin(campaignId, characterId, setting, data);
  }

  async act(campaignId: number, accountId: string, data: CombatActDTO): Promise<CombatViewReturn> {
    return await this.onPlayerTurn(campaignId, accountId, async (battle, player) => {
      const kit = await this.loadPlayerKit(battle.characterId, battle.combat.campaignId);
      const plan = buildPlayerActions(kit, battle.combat.turn).find((entry) => entry.id === data.actionId);

      if (!plan) throw new NotValid('That action is not available');
      if (!plan.isAvailable) throw new NotValid(plan.unavailableReason ?? 'That action is not available');

      const target = this.pickPlayerTarget(battle, player, plan, data.targetKey);

      await sequelize.transaction(async (transaction) => {
        this.spendCost(battle.combat, plan.cost);
        if (plan.spellSlotLevel && plan.spellId) {
          await this.spellbookService.spendSlot(battle.characterId, plan.spellSlotLevel, plan.spellId, transaction);
        }
        if (plan.resourceName && plan.resourceCost) {
          await this.characterStateService.changeResource(battle.characterId, plan.resourceName, -plan.resourceCost, transaction);
        }

        await this.resolvePlayerPlan(battle, player, plan, target, transaction);
        this.combatService.settleOutcome(battle.combat);
        await this.finishIfEnded(battle, transaction);
        await this.combatService.save(battle.combat, transaction);
      });
    });
  }

  async move(campaignId: number, accountId: string, data: CombatMoveDTO): Promise<CombatViewReturn> {
    return await this.onPlayerTurn(campaignId, accountId, async (battle, player) => {
      if (!player.position) throw new NotValid('You are not on the map');

      const destination = { x: data.x, y: data.y };
      const costs = movementCosts(battle.poi.map, player.position, battle.combat.turn.movementLeftFeet, this.occupiedBy(battle, player));
      const reached = costs.get(pointKey(destination));
      if (!reached) throw new NotValid('You cannot reach that tile this turn');

      await sequelize.transaction(async (transaction) => {
        await this.gameStateService.setPlayerLocation(campaignId, battle.characterId, battle.poi.id, destination, transaction);
        battle.combat.turn.movementLeftFeet -= reached.feet;
        await this.combatService.save(battle.combat, transaction);
      });
    });
  }

  async endTurn(campaignId: number, accountId: string): Promise<CombatViewReturn> {
    return await this.onPlayerTurn(campaignId, accountId, async (battle) => {
      this.combatService.advanceTurn(battle.combat, (combatant) => this.speedOf(battle, combatant));
      await this.combatService.save(battle.combat);
      await this.playEnemies(battle);
    });
  }

  async advance(campaignId: number, accountId: string): Promise<CombatViewReturn> {
    const { characterId, language } = await this.requirePlayer(campaignId, accountId);

    return await this.withLock(campaignId, async () => {
      const combat = await this.combatService.requireActive(campaignId);
      const battle = await this.loadBattle(campaignId, characterId, combat, language);
      await this.playEnemies(battle);

      return await this.buildView(await this.reload(battle));
    });
  }

  async flee(campaignId: number, accountId: string): Promise<CombatViewReturn> {
    return await this.onPlayerTurn(campaignId, accountId, async (battle, player) => {
      const threat = this.activeFighters(battle, CombatSideEnum.ENEMY).find(
        (enemy) => enemy.position && player.position && distanceFeet(enemy.position, player.position) <= MELEE_REACH_FEET
      );
      if (threat) throw new NotValid(`${threat.combatant.name} is right next to you. Move away first.`);

      this.combatService.addLog(battle.combat, player.combatant.key, `${player.combatant.name} flees the fight.`, [
        { targetKey: player.combatant.key, kind: CombatEffectKindEnum.FLED },
      ]);
      this.combatService.endWith(battle.combat, CombatOutcomeEnum.FLED);

      await sequelize.transaction(async (transaction) => {
        await this.finishIfEnded(battle, transaction);
        await this.combatService.save(battle.combat, transaction);
      });
    });
  }

  // ------------------------------------------
  // Starting
  // ------------------------------------------

  private async begin(
    campaignId: number,
    characterId: number,
    setting: { themePrompt: string; language: string },
    data: StartCombatDTO
  ): Promise<void> {
    if (await this.combatService.getUnresolved(campaignId)) throw new Conflict('A fight is already going on');

    const state = await this.gameStateService.get(campaignId);
    const poi = await this.sceneService.getPoi(campaignId, this.requireCurrentPoi(state.currentPoiId));
    const layout = await this.sceneService.getLayout(poi, state.playerPosition);
    const sheet = await this.characterStateService.getSheet(characterId);

    const unique = data.enemies.filter(
      (enemy, index) => data.enemies.findIndex((other) => other.kind === enemy.kind && other.refId === enemy.refId) === index
    );
    if (unique.length === 0) throw new NotValid('A fight needs at least one enemy');

    const isSurprised = (side: CombatSideEnum): boolean => data.surprised === side;
    const combatants: Combatant[] = [
      this.newCombatant(CombatantKindEnum.PLAYER, characterId, sheet.name, CombatSideEnum.PLAYER, sheet.stats.dex, isSurprised(CombatSideEnum.PLAYER)),
    ];

    for (const enemy of unique) {
      if (enemy.kind === CombatantKindEnum.NPC) {
        const occupant = layout.npcs.find((npc) => npc.npcId === enemy.refId);
        if (!occupant) throw new NotValid(`NPC ${enemy.refId} is not here`);
        if (occupant.status !== NpcStatusEnum.ALIVE) throw new NotValid(`${occupant.name} cannot fight`);

        const npc = await this.npcService.getById(enemy.refId, campaignId);
        const profile =
          (await this.npcService.getCombatProfile(npc.id)) ??
          (await this.npcService.generateCombatProfile(npc, setting, challengeCeilingFor(state.partyLevel)));

        combatants.push(
          this.newCombatant(CombatantKindEnum.NPC, npc.id, npc.name, CombatSideEnum.ENEMY, profile.stat.dex, isSurprised(CombatSideEnum.ENEMY))
        );
        continue;
      }

      const occupant = layout.monsters.find((monster) => monster.instanceId === enemy.refId);
      if (!occupant) throw new NotValid(`Monster ${enemy.refId} is not here`);
      if (occupant.status !== MonsterStatusEnum.ALIVE) throw new NotValid(`${occupant.name} cannot fight`);

      const monster = await this.monsterService.getById(occupant.monsterId, campaignId);
      combatants.push(
        this.newCombatant(CombatantKindEnum.MONSTER, occupant.instanceId, occupant.name, CombatSideEnum.ENEMY, monster.stat.dex, isSurprised(CombatSideEnum.ENEMY))
      );
    }

    // Highest initiative first; ties go to the higher Dexterity score, then chance
    const ordered = combatants
      .map((combatant) => ({ combatant, tieBreak: Math.random() }))
      .sort(
        (first, second) =>
          second.combatant.initiative - first.combatant.initiative ||
          second.combatant.dexScore - first.combatant.dexScore ||
          first.tieBreak - second.tieBreak
      )
      .map((entry) => entry.combatant);

    const numbered = this.numberDuplicates(ordered);
    const speedOfFirst = numbered[0].kind === CombatantKindEnum.PLAYER ? sheet.speed : DEFAULT_SPEED_FEET;

    await sequelize.transaction(async (transaction) => {
      const combat = await this.combatService.create(campaignId, poi.id, data.startedBy, numbered, transaction);
      combat.turn = { actionUsed: false, bonusActionUsed: false, movementLeftFeet: speedOfFirst };
      this.combatService.addLog(
        combat,
        'system',
        `Initiative: ${numbered.map((combatant) => `${combatant.name} ${combatant.initiative}`).join(', ')}.`
      );
      await this.combatService.save(combat, transaction);
      await this.gameStateService.update(campaignId, { mode: CampaignModeEnum.COMBAT }, transaction);
    });

    // The first creature's real speed, once its stats are loaded
    const combat = await this.combatService.requireActive(campaignId);
    const battle = await this.loadBattle(campaignId, characterId, combat, setting.language);
    combat.turn.movementLeftFeet = this.speedOf(battle, combat.combatants[0]);
    await this.combatService.save(combat);
  }

  private newCombatant(
    kind: CombatantKindEnum,
    refId: number,
    name: string,
    side: CombatSideEnum,
    dexScore: number,
    isSurprised: boolean
  ): Combatant {
    return {
      key: `${kind}:${refId}`,
      kind,
      refId,
      name,
      side,
      initiative: rollInitiative(dexScore),
      dexScore,
      status: CombatantStatusEnum.ACTIVE,
      isSurprised,
      isDodging: false,
      isDisengaged: false,
    };
  }

  /** "Goblin", "Goblin" becomes "Goblin 1", "Goblin 2" so the log and the AI can tell them apart */
  private numberDuplicates(combatants: Combatant[]): Combatant[] {
    const counts = new Map<string, number>();
    combatants.forEach((combatant) => counts.set(combatant.name, (counts.get(combatant.name) ?? 0) + 1));

    const seen = new Map<string, number>();
    return combatants.map((combatant) => {
      if ((counts.get(combatant.name) ?? 0) < 2) return combatant;

      const number = (seen.get(combatant.name) ?? 0) + 1;
      seen.set(combatant.name, number);
      return { ...combatant, name: `${combatant.name} ${number}` };
    });
  }

  // ------------------------------------------
  // Turn flow
  // ------------------------------------------

  private async onPlayerTurn(
    campaignId: number,
    accountId: string,
    run: (battle: Battle, player: Fighter) => Promise<void>
  ): Promise<CombatViewReturn> {
    const { characterId, language } = await this.requirePlayer(campaignId, accountId);

    return await this.withLock(campaignId, async () => {
      const combat = await this.combatService.requireActive(campaignId);
      const battle = await this.loadBattle(campaignId, characterId, combat, language);
      const active = this.combatService.activeCombatant(combat);

      if (!active || active.kind !== CombatantKindEnum.PLAYER) throw new Conflict('It is not your turn');

      await run(battle, battle.fighters.get(active.key)!);
      return await this.buildView(await this.reload(battle));
    });
  }

  /** Plays every enemy turn in a row until the player is up or the fight is over. */
  private async playEnemies(battle: Battle): Promise<void> {
    for (let step = 0; step < MAX_ENEMY_TURNS_PER_REQUEST; step++) {
      const active = this.combatService.activeCombatant(battle.combat);
      if (!active) return;

      const fighter = battle.fighters.get(active.key);
      const isSurprisedNow = active.isSurprised && battle.combat.round === 1;

      if (active.kind === CombatantKindEnum.PLAYER && !isSurprisedNow) return;

      if (isSurprisedNow) {
        active.isSurprised = false;
        this.combatService.addLog(battle.combat, active.key, `${active.name} is caught off guard and loses the turn.`, [
          { targetKey: active.key, kind: CombatEffectKindEnum.SURPRISED },
        ]);
      } else if (fighter && fighter.combatant.status === CombatantStatusEnum.ACTIVE) {
        await this.playEnemyTurn(battle, fighter);
      }

      if (this.combatService.settleOutcome(battle.combat)) {
        await sequelize.transaction(async (transaction) => {
          await this.finishIfEnded(battle, transaction);
          await this.combatService.save(battle.combat, transaction);
        });
        return;
      }

      this.combatService.advanceTurn(battle.combat, (combatant) => this.speedOf(battle, combatant));
      await this.combatService.save(battle.combat);
    }
  }

  private async playEnemyTurn(battle: Battle, fighter: Fighter): Promise<void> {
    const decision = await decideEnemyTurn(this.aiProvider, {
      self: {
        key: fighter.combatant.key,
        name: fighter.combatant.name,
        hp: fighter.hp,
        maxHp: fighter.maxHp,
        description: fighter.description,
      },
      actions: fighter.actions,
      others: [...battle.fighters.values()]
        .filter((other) => other !== fighter && other.combatant.status === CombatantStatusEnum.ACTIVE)
        .map((other) => ({
          key: other.combatant.key,
          name: other.combatant.name,
          side: other.combatant.side === fighter.combatant.side ? ('ally' as const) : ('foe' as const),
          hpPercent: Math.round((other.hp / Math.max(1, other.maxHp)) * 100),
          distanceFeet: other.position && fighter.position ? distanceFeet(other.position, fighter.position) : 999,
        })),
      round: battle.combat.round,
      language: battle.language,
    });

    await sequelize.transaction(async (transaction) => {
      if (decision.line) this.combatService.addLog(battle.combat, fighter.combatant.key, `${fighter.combatant.name}: “${decision.line}”`);
      await this.carryOutDecision(battle, fighter, decision, transaction);
      await this.combatService.save(battle.combat, transaction);
    });
  }

  private async carryOutDecision(battle: Battle, fighter: Fighter, decision: EnemyDecision, transaction: Transaction): Promise<void> {
    const name = fighter.combatant.name;

    if (decision.intent === EnemyIntentEnum.FLEE) {
      fighter.combatant.status = CombatantStatusEnum.FLED;
      this.combatService.addLog(battle.combat, fighter.combatant.key, `${name} flees.`, [
        { targetKey: fighter.combatant.key, kind: CombatEffectKindEnum.FLED },
      ]);
      if (fighter.combatant.kind === CombatantKindEnum.MONSTER) {
        await this.monsterService.updateInstance(fighter.combatant.refId, { status: MonsterStatusEnum.FLED }, transaction);
        await this.sceneService.removeMonster(fighter.combatant.refId, transaction);
      }
      return;
    }

    if (decision.intent === EnemyIntentEnum.DODGE) {
      fighter.combatant.isDodging = true;
      this.combatService.addLog(battle.combat, fighter.combatant.key, `${name} takes a defensive stance.`, [
        { targetKey: fighter.combatant.key, kind: CombatEffectKindEnum.DODGE },
      ]);
      return;
    }

    const target = decision.targetKey ? battle.fighters.get(decision.targetKey) : undefined;
    const foe = target && target.combatant.status === CombatantStatusEnum.ACTIVE ? target : this.closestFoe(battle, fighter);

    if (decision.intent === EnemyIntentEnum.DASH) {
      battle.combat.turn.movementLeftFeet += fighter.speedFeet;
      if (foe) await this.moveToward(battle, fighter, foe, 0, transaction);
      this.combatService.addLog(battle.combat, fighter.combatant.key, `${name} dashes.`, [
        { targetKey: fighter.combatant.key, kind: CombatEffectKindEnum.DASH },
      ]);
      return;
    }

    const action = this.findAction(fighter, decision.action, CreatureActionCostEnum.ACTION) ?? this.findAttack(fighter);
    if (!action) {
      this.combatService.addLog(battle.combat, fighter.combatant.key, `${name} hesitates.`);
      return;
    }

    await this.useCreatureAction(battle, fighter, action, foe ?? null, transaction);

    const bonus = this.findAction(fighter, decision.bonusAction, CreatureActionCostEnum.BONUS_ACTION);
    if (bonus) await this.useCreatureAction(battle, fighter, bonus, foe ?? null, transaction);
  }

  private async useCreatureAction(
    battle: Battle,
    fighter: Fighter,
    action: CreatureAction,
    foe: Fighter | null,
    transaction: Transaction
  ): Promise<void> {
    const name = fighter.combatant.name;

    if (action.kind === CreatureActionKindEnum.MULTIATTACK) {
      const attacks = (action.attacks ?? [])
        .map((attackName) => this.findAction(fighter, attackName, null))
        .filter((entry): entry is CreatureAction => Boolean(entry) && entry!.kind !== CreatureActionKindEnum.MULTIATTACK);

      for (const attack of attacks.length ? attacks : [this.findAttack(fighter)].filter((entry): entry is CreatureAction => Boolean(entry))) {
        const target = foe && foe.combatant.status === CombatantStatusEnum.ACTIVE ? foe : this.closestFoe(battle, fighter);
        if (!target) return;
        await this.useCreatureAction(battle, fighter, attack, target, transaction);
      }
      return;
    }

    if (action.kind === CreatureActionKindEnum.HEAL) {
      const healing = parseDice(action.healing);
      const amount = healing ? rollDice(healing).total : 0;
      await this.changeHp(battle, fighter, amount, transaction);
      this.combatService.addLog(battle.combat, fighter.combatant.key, `${name} uses ${action.name} and heals ${amount}.`, [
        { targetKey: fighter.combatant.key, kind: CombatEffectKindEnum.HEAL, amount },
      ]);
      return;
    }

    if (action.kind === CreatureActionKindEnum.EFFECT || !action.kind) {
      this.combatService.addLog(battle.combat, fighter.combatant.key, `${name} uses ${action.name}.`, [
        { targetKey: fighter.combatant.key, kind: CombatEffectKindEnum.EFFECT, label: action.name },
      ]);
      return;
    }

    if (!foe) return;

    const reach = action.reachFeet ?? action.rangeFeet ?? MELEE_REACH_FEET;
    await this.moveToward(battle, fighter, foe, reach, transaction);
    if (!fighter.position || !foe.position || distanceFeet(fighter.position, foe.position) > reach) {
      this.combatService.addLog(battle.combat, fighter.combatant.key, `${name} closes in on ${foe.combatant.name}.`);
      return;
    }

    const damage = parseDice(action.damage);
    if (action.kind === CreatureActionKindEnum.SAVE) {
      await this.resolveSave(battle, fighter, foe, {
        label: action.name,
        ability: action.saveAbility ?? 'dex',
        dc: action.saveDc ?? 12,
        damage: damage ? [damage] : [],
        damageBonus: 0,
        successPercent: action.saveSuccessPercent ?? 0,
        transaction,
      });
      return;
    }

    await this.resolveAttack(battle, fighter, foe, {
      label: action.name,
      attackBonus: action.attackBonus ?? fighter.proficiencyBonus + abilityModifier(fighter.stats.str),
      damage: damage ? [damage] : [],
      damageBonus: 0,
      transaction,
    });
  }

  private async moveToward(battle: Battle, fighter: Fighter, foe: Fighter, reachFeet: number, transaction: Transaction): Promise<void> {
    if (!fighter.position || !foe.position) return;
    if (reachFeet > 0 && distanceFeet(fighter.position, foe.position) <= reachFeet) return;

    const step = stepToward(battle.poi.map, fighter.position, foe.position, battle.combat.turn.movementLeftFeet, this.occupiedBy(battle, fighter));
    if (step.feet === 0) return;

    fighter.position = step.point;
    battle.combat.turn.movementLeftFeet -= step.feet;
    if (fighter.combatant.kind === CombatantKindEnum.NPC) {
      await this.sceneService.placeNpc(fighter.combatant.refId, battle.poi.id, step.point, transaction);
    } else if (fighter.combatant.kind === CombatantKindEnum.MONSTER) {
      await this.sceneService.placeMonster(fighter.combatant.refId, battle.poi.id, step.point, transaction);
    }
  }

  // ------------------------------------------
  // The player's actions
  // ------------------------------------------

  private pickPlayerTarget(battle: Battle, player: Fighter, plan: PlayerActionPlan, targetKey?: string): Fighter | null {
    if (plan.target === 'self' || plan.target === 'ally') return player;
    if (plan.target === 'none') return targetKey ? (battle.fighters.get(targetKey) ?? null) : null;

    const target = targetKey ? battle.fighters.get(targetKey) : undefined;
    if (!target || target.combatant.side !== CombatSideEnum.ENEMY || target.combatant.status !== CombatantStatusEnum.ACTIVE) {
      throw new NotValid('Choose an enemy who is still fighting');
    }
    if (!player.position || !target.position) throw new NotValid('That target is not on the map');

    const distance = distanceFeet(player.position, target.position);
    const range = Math.max(plan.rangeFeet, MELEE_REACH_FEET);
    if (distance > range) throw new NotValid(`${target.combatant.name} is ${distance} ft away; ${plan.name} reaches ${range} ft`);

    return target;
  }

  private spendCost(combat: CombatReturn, cost: ActionCostEnum): void {
    if (cost === ActionCostEnum.ACTION) combat.turn.actionUsed = true;
    if (cost === ActionCostEnum.BONUS_ACTION) combat.turn.bonusActionUsed = true;
  }

  private async resolvePlayerPlan(
    battle: Battle,
    player: Fighter,
    plan: PlayerActionPlan,
    target: Fighter | null,
    transaction: Transaction
  ): Promise<void> {
    const name = player.combatant.name;
    const key = player.combatant.key;

    switch (plan.resolution) {
      case CombatResolutionEnum.ATTACK:
        await this.resolveAttack(battle, player, target!, {
          label: plan.name,
          attackBonus: plan.attackBonus ?? 0,
          damage: plan.damage ?? [],
          damageBonus: plan.damageBonus ?? 0,
          transaction,
        });
        return;
      case CombatResolutionEnum.SAVE:
        await this.resolveSave(battle, player, target!, {
          label: plan.name,
          ability: plan.saveAbility ?? 'dex',
          dc: plan.saveDc ?? 10,
          damage: plan.damage ?? [],
          damageBonus: plan.damageBonus ?? 0,
          successPercent: plan.saveSuccessPercent ?? 0,
          transaction,
        });
        return;
      case CombatResolutionEnum.HEAL: {
        const amount = plan.healing ? rollDice(plan.healing, plan.healingBonus ?? 0).total : 0;
        await this.changeHp(battle, player, amount, transaction);
        this.combatService.addLog(battle.combat, key, `${name} casts ${plan.name} and heals ${amount}.`, [
          { targetKey: key, kind: CombatEffectKindEnum.HEAL, amount },
        ]);
        return;
      }
      case CombatResolutionEnum.DASH:
        battle.combat.turn.movementLeftFeet += player.speedFeet;
        this.combatService.addLog(battle.combat, key, `${name} dashes.`, [{ targetKey: key, kind: CombatEffectKindEnum.DASH }]);
        return;
      case CombatResolutionEnum.DODGE:
        player.combatant.isDodging = true;
        this.combatService.addLog(battle.combat, key, `${name} takes the Dodge action.`, [{ targetKey: key, kind: CombatEffectKindEnum.DODGE }]);
        return;
      case CombatResolutionEnum.DISENGAGE:
        player.combatant.isDisengaged = true;
        this.combatService.addLog(battle.combat, key, `${name} disengages.`, [{ targetKey: key, kind: CombatEffectKindEnum.DISENGAGE }]);
        return;
      case CombatResolutionEnum.EFFECT: {
        const aim = target && target !== player ? ` on ${target.combatant.name}` : '';
        this.combatService.addLog(battle.combat, key, `${name} uses ${plan.name}${aim}.`, [
          { targetKey: target && target !== player ? target.combatant.key : key, kind: CombatEffectKindEnum.EFFECT, label: plan.name },
        ]);
        return;
      }
    }
  }

  // ------------------------------------------
  // Rolls
  // ------------------------------------------

  private async resolveAttack(
    battle: Battle,
    attacker: Fighter,
    target: Fighter,
    attack: { label: string; attackBonus: number; damage: DiceExpression[]; damageBonus: number; transaction: Transaction }
  ): Promise<void> {
    const dice = target.combatant.isDodging ? [rollDieOf(20), rollDieOf(20)] : [rollDieOf(20)];
    const kept = Math.min(...dice);
    const total = kept + attack.attackBonus;
    const isCritical = kept === 20;
    const isHit = kept !== 1 && (isCritical || total >= target.ac);
    const rollText = `${dice.length > 1 ? `${dice.join('/')} with disadvantage` : kept}${attack.attackBonus >= 0 ? '+' : ''}${attack.attackBonus} = ${total} vs AC ${target.ac}`;

    if (!isHit) {
      this.combatService.addLog(
        battle.combat,
        attacker.combatant.key,
        `${attacker.combatant.name} attacks ${target.combatant.name} with ${attack.label} and misses (${rollText}).`,
        [{ targetKey: target.combatant.key, kind: CombatEffectKindEnum.MISS }]
      );
      return;
    }

    const amount = this.rollDamage(attack.damage, attack.damageBonus, isCritical);
    await this.changeHp(battle, target, -amount.total, attack.transaction);
    this.combatService.addLog(
      battle.combat,
      attacker.combatant.key,
      `${attacker.combatant.name} ${isCritical ? 'lands a critical hit on' : 'hits'} ${target.combatant.name} with ${attack.label} (${rollText}) for ${amount.text}.${this.downText(target)}`,
      this.hitEffects(target, isCritical ? CombatEffectKindEnum.CRITICAL : CombatEffectKindEnum.DAMAGE, amount.total)
    );
  }

  private async resolveSave(
    battle: Battle,
    source: Fighter,
    target: Fighter,
    save: {
      label: string;
      ability: AbilityKey;
      dc: number;
      damage: DiceExpression[];
      damageBonus: number;
      successPercent: number;
      transaction: Transaction;
    }
  ): Promise<void> {
    const roll = rollDieOf(20);
    const bonus = abilityModifier(target.stats[save.ability]) + (target.saveProficiencies.includes(save.ability) ? target.proficiencyBonus : 0);
    const isSuccess = roll + bonus >= save.dc;
    const rollText = `${save.ability.toUpperCase()} save ${roll}${bonus >= 0 ? '+' : ''}${bonus} = ${roll + bonus} vs DC ${save.dc}`;

    if (save.damage.length === 0) {
      this.combatService.addLog(
        battle.combat,
        source.combatant.key,
        `${source.combatant.name} uses ${save.label} on ${target.combatant.name}: ${isSuccess ? 'resisted' : 'it takes hold'} (${rollText}).`,
        [
          isSuccess
            ? { targetKey: target.combatant.key, kind: CombatEffectKindEnum.RESISTED }
            : { targetKey: target.combatant.key, kind: CombatEffectKindEnum.EFFECT, label: save.label },
        ]
      );
      return;
    }

    const rolled = this.rollDamage(save.damage, save.damageBonus, false);
    const amount = isSuccess ? Math.floor((rolled.total * save.successPercent) / 100) : rolled.total;
    await this.changeHp(battle, target, -amount, save.transaction);
    this.combatService.addLog(
      battle.combat,
      source.combatant.key,
      `${source.combatant.name} uses ${save.label} on ${target.combatant.name} (${rollText}): ${isSuccess ? 'saved' : 'failed'}, ${amount} damage.${this.downText(target)}`,
      [
        ...(isSuccess ? [{ targetKey: target.combatant.key, kind: CombatEffectKindEnum.SAVED }] : []),
        ...this.hitEffects(target, CombatEffectKindEnum.DAMAGE, amount),
      ]
    );
  }

  private rollDamage(damage: DiceExpression[], bonus: number, isCritical: boolean): { total: number; text: string } {
    const rolls = damage.map((dice, index) => rollDice(dice, index === 0 ? bonus : 0, isCritical));
    const total = rolls.reduce((sum, roll) => sum + roll.total, 0);
    const types = [...new Set(rolls.map((roll) => roll.damageType).filter(Boolean))];

    return { total, text: `${total}${types.length ? ` ${types.join(' and ')}` : ''} damage` };
  }

  /** Damage on the target, and a second mark when it went down */
  private hitEffects(target: Fighter, kind: CombatEffectKindEnum, amount: number): CombatEffect[] {
    const effects: CombatEffect[] = [{ targetKey: target.combatant.key, kind, amount }];
    if (target.combatant.status === CombatantStatusEnum.DOWN) effects.push({ targetKey: target.combatant.key, kind: CombatEffectKindEnum.DOWN });

    return effects;
  }

  private downText(target: Fighter): string {
    return target.combatant.status === CombatantStatusEnum.DOWN ? ` ${target.combatant.name} goes down!` : '';
  }

  /** Damage (negative) or healing, saved where that creature's HP lives. Reaching 0 takes it out of the fight. */
  private async changeHp(battle: Battle, fighter: Fighter, delta: number, transaction: Transaction): Promise<void> {
    if (delta === 0) return;
    const { combatant } = fighter;

    if (combatant.kind === CombatantKindEnum.PLAYER) {
      const result = await this.characterStateService.changeHp(combatant.refId, delta, transaction);
      fighter.hp = result.hp;
    } else if (combatant.kind === CombatantKindEnum.NPC) {
      const result = await this.npcService.changeCombatHp(combatant.refId, battle.campaignId, { amount: delta }, transaction);
      fighter.hp = result.hp;
      if (result.hp === 0) await this.npcService.setStatus(combatant.refId, battle.campaignId, NpcStatusEnum.UNCONSCIOUS, transaction);
    } else {
      fighter.hp = Math.max(0, Math.min(fighter.maxHp, fighter.hp + delta));
      await this.monsterService.updateInstance(
        combatant.refId,
        { hp: fighter.hp, ...(fighter.hp === 0 ? { status: MonsterStatusEnum.DEAD } : {}) },
        transaction
      );
    }

    if (fighter.hp === 0) combatant.status = CombatantStatusEnum.DOWN;
  }

  // ------------------------------------------
  // Ending
  // ------------------------------------------

  /** Back to the story: the DM narrates the aftermath on the player's next request. */
  private async finishIfEnded(battle: Battle, transaction: Transaction): Promise<void> {
    if (battle.combat.status !== CombatStatusEnum.ENDED) return;

    const outcomes: Record<CombatOutcomeEnum, string> = {
      [CombatOutcomeEnum.VICTORY]: 'The fight is won.',
      [CombatOutcomeEnum.DEFEAT]: 'You fall.',
      [CombatOutcomeEnum.FLED]: 'You escape the fight.',
    };
    this.combatService.addLog(battle.combat, 'system', outcomes[battle.combat.outcome!]);
    await this.gameStateService.update(battle.campaignId, { mode: CampaignModeEnum.NARRATIVE }, transaction);
  }

  // ------------------------------------------
  // Loading
  // ------------------------------------------

  private async loadBattle(campaignId: number, characterId: number, combat: CombatReturn, language: string): Promise<Battle> {
    const state = await this.gameStateService.get(campaignId);
    const poi = await this.sceneService.getPoi(campaignId, combat.poiId);
    const playerPosition = state.currentPoiId === combat.poiId ? state.playerPosition : null;
    const layout = await this.sceneService.getLayout(poi, playerPosition);

    const fighters = new Map<string, Fighter>();
    for (const combatant of combat.combatants) {
      const fighter = await this.loadFighter(campaignId, combatant, layout, playerPosition);
      if (fighter) fighters.set(combatant.key, fighter);
    }

    return { campaignId, characterId, combat, poi, fighters, language };
  }

  private async loadFighter(
    campaignId: number,
    combatant: Combatant,
    layout: Awaited<ReturnType<ISceneService['getLayout']>>,
    playerPosition: Point | null
  ): Promise<Fighter | null> {
    if (combatant.kind === CombatantKindEnum.PLAYER) {
      const sheet = await this.characterStateService.getSheet(combatant.refId);
      return {
        combatant,
        ac: sheet.ac,
        hp: sheet.hp,
        maxHp: sheet.maxHp,
        stats: sheet.stats,
        saveProficiencies: sheet.savingThrowProficiencies,
        proficiencyBonus: proficiencyBonusAt(sheet.level),
        speedFeet: sheet.speed,
        position: playerPosition,
        actions: [],
        description: null,
      };
    }

    if (combatant.kind === CombatantKindEnum.NPC) {
      const profile = await this.npcService.getCombatProfile(combatant.refId);
      if (!profile) return null;

      // Creatures use their challenge rating where a character uses its level
      const crBonus = proficiencyBonusAt(Math.ceil(profile.crEquivalent ?? 1));
      return {
        combatant,
        ac: profile.ac,
        hp: profile.hp,
        maxHp: profile.maxHp,
        stats: profile.stat,
        saveProficiencies: [],
        proficiencyBonus: crBonus,
        speedFeet: profile.speed || DEFAULT_SPEED_FEET,
        position: layout.npcs.find((npc) => npc.npcId === combatant.refId)?.position ?? null,
        actions: profile.actions,
        description: null,
      };
    }

    const occupant = layout.monsters.find((monster) => monster.instanceId === combatant.refId);
    const instance = occupant ?? (await this.monsterService.getInstance(combatant.refId, campaignId));
    const monster = await this.monsterService.getById(instance.monsterId, campaignId);

    return {
      combatant,
      ac: monster.ac,
      hp: instance.hp,
      maxHp: instance.maxHp,
      stats: monster.stat,
      saveProficiencies: [],
      proficiencyBonus: proficiencyBonusAt(Math.max(1, Math.ceil(monster.cr))),
      speedFeet: monster.speed?.walk || DEFAULT_SPEED_FEET,
      position: occupant?.position ?? null,
      actions: monster.actions,
      description: monster.description,
    };
  }

  private async loadPlayerKit(characterId: number, campaignId: number): Promise<PlayerCombatKit> {
    const sheet = await this.characterStateService.getSheet(characterId);
    const [items, spellbook, characterClass] = await Promise.all([
      this.equipmentService.getItems(characterId),
      this.spellbookService.get(characterId),
      sheet.classId ? this.classService.getById(sheet.classId, campaignId) : Promise.resolve(null),
    ]);
    const proficiencyBonus = proficiencyBonusAt(sheet.level);
    const ability = characterClass?.spellcastingProperties?.spellcastingAbility as AbilityKey | undefined;
    const modifier = ability ? abilityModifier(sheet.stats[ability]) : 0;

    return {
      sheet: { ...sheet, proficiencyBonus },
      items,
      spellcasting:
        spellbook && ability
          ? {
              ability,
              saveDc: 8 + proficiencyBonus + modifier,
              attackBonus: proficiencyBonus + modifier,
              spells: spellbook.spells,
              slots: spellbook.slots,
            }
          : null,
      features: (characterClass?.features ?? []).filter((feature) => feature.level <= sheet.level),
      classResources: characterClass?.resources ?? [],
    };
  }

  private async reload(battle: Battle): Promise<Battle> {
    const combat = await this.combatService.getById(battle.combat.id, battle.campaignId);
    return await this.loadBattle(battle.campaignId, battle.characterId, combat, battle.language);
  }

  /** The account's campaign, its character and the language the enemies speak in */
  private async requirePlayer(campaignId: number, accountId: string): Promise<{ characterId: number; language: string }> {
    const { characterId } = await this.campaignContext.requirePlayable(campaignId, accountId);
    const campaign = await this.campaignService.getById(campaignId, accountId);
    return { characterId, language: campaign.language };
  }

  // ------------------------------------------
  // View
  // ------------------------------------------

  private async buildView(battle: Battle): Promise<CombatViewReturn> {
    const { combat } = battle;
    const active = this.combatService.activeCombatant(combat);
    const isPlayerTurn = active?.kind === CombatantKindEnum.PLAYER;
    const player = [...battle.fighters.values()].find((fighter) => fighter.combatant.kind === CombatantKindEnum.PLAYER);

    let actions: CombatActionReturn[] = [];
    let reachable: Point[] = [];
    if (isPlayerTurn && player) {
      const kit = await this.loadPlayerKit(battle.characterId, battle.campaignId);
      actions = buildPlayerActions(kit, combat.turn).map((plan) => this.toActionReturn(plan));
      if (player.position) {
        reachable = [...movementCosts(battle.poi.map, player.position, combat.turn.movementLeftFeet, this.occupiedBy(battle, player)).values()]
          .filter((entry) => entry.feet > 0)
          .map((entry) => entry.point);
      }
    }

    return {
      id: combat.id,
      poiId: combat.poiId,
      status: combat.status,
      outcome: combat.outcome,
      round: combat.round,
      activeKey: active?.key ?? null,
      isPlayerTurn,
      needsAftermath: combat.status === CombatStatusEnum.ENDED && combat.resolvedTurnNumber === null,
      combatants: combat.combatants.map((combatant) => {
        const fighter = battle.fighters.get(combatant.key);
        return {
          key: combatant.key,
          kind: combatant.kind,
          refId: combatant.refId,
          name: combatant.name,
          side: combatant.side,
          status: combatant.status,
          initiative: combatant.initiative,
          hp: fighter?.hp ?? 0,
          maxHp: fighter?.maxHp ?? 0,
          ac: combatant.kind === CombatantKindEnum.PLAYER ? (fighter?.ac ?? null) : null,
          position: fighter?.position ?? null,
          isDodging: combatant.isDodging,
        };
      }),
      turn: combat.turn,
      actions,
      reachable,
      log: combat.log.slice(-LOG_SHOWN),
    };
  }

  private toActionReturn(plan: PlayerActionPlan): CombatActionReturn {
    return {
      id: plan.id,
      name: plan.name,
      source: plan.source,
      cost: plan.cost,
      resolution: plan.resolution,
      target: plan.target,
      rangeFeet: plan.rangeFeet,
      detail: plan.detail,
      consumes: plan.consumes,
      description: plan.description,
      isAvailable: plan.isAvailable,
      unavailableReason: plan.unavailableReason,
    };
  }

  // ------------------------------------------
  // Helpers
  // ------------------------------------------

  private async withLock<T>(campaignId: number, run: () => Promise<T>): Promise<T> {
    const state = await this.gameStateService.get(campaignId);
    if (state.status !== GameStatusEnum.ACTIVE) throw new Conflict('The adventure has not begun yet');
    if (!(await this.gameStateService.lockTurn(campaignId))) throw new Conflict('Wait for the current turn to finish');

    try {
      return await run();
    } finally {
      await this.gameStateService.unlockTurn(campaignId);
    }
  }

  private requireCurrentPoi(poiId: number | null): number {
    if (!poiId) throw new NotValid('You are not in a place where a fight can happen');
    return poiId;
  }

  private activeFighters(battle: Battle, side: CombatSideEnum): Fighter[] {
    return [...battle.fighters.values()].filter(
      (fighter) => fighter.combatant.side === side && fighter.combatant.status === CombatantStatusEnum.ACTIVE
    );
  }

  private closestFoe(battle: Battle, fighter: Fighter): Fighter | null {
    const foes = this.activeFighters(battle, fighter.combatant.side === CombatSideEnum.PLAYER ? CombatSideEnum.ENEMY : CombatSideEnum.PLAYER);
    if (!fighter.position) return foes[0] ?? null;

    return foes.sort((first, second) => this.distanceTo(fighter, first) - this.distanceTo(fighter, second))[0] ?? null;
  }

  private distanceTo(from: Fighter, to: Fighter): number {
    return from.position && to.position ? distanceFeet(from.position, to.position) : Number.MAX_SAFE_INTEGER;
  }

  /** Tiles other creatures still standing in the fight stand on */
  private occupiedBy(battle: Battle, mover: Fighter): Set<string> {
    const occupied = new Set<string>();
    for (const fighter of battle.fighters.values()) {
      if (fighter === mover || !fighter.position || fighter.combatant.status === CombatantStatusEnum.FLED) continue;
      occupied.add(pointKey(fighter.position));
    }
    return occupied;
  }

  private findAction(fighter: Fighter, name: string | null, cost: CreatureActionCostEnum | null): CreatureAction | null {
    if (!name) return null;
    const wanted = name.trim().toLowerCase();

    return (
      fighter.actions.find(
        (action) => action.name.trim().toLowerCase() === wanted && (cost === null || action.cost === cost)
      ) ?? null
    );
  }

  private findAttack(fighter: Fighter): CreatureAction | null {
    return (
      fighter.actions.find((action) => action.kind === CreatureActionKindEnum.MULTIATTACK) ??
      fighter.actions.find((action) => action.kind === CreatureActionKindEnum.ATTACK && action.cost === CreatureActionCostEnum.ACTION) ??
      null
    );
  }

  private speedOf(battle: Battle, combatant: Combatant): number {
    return battle.fighters.get(combatant.key)?.speedFeet ?? DEFAULT_SPEED_FEET;
  }
}
