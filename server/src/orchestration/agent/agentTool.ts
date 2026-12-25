import { z } from 'zod';

// interfaces
import { RequestedCheck } from '@/interfaces/ICheck';
import { StartCombatDTO } from '@/interfaces/ICombat';
import { TurnEvent } from '@/interfaces/IPlay';

// utils
import { AgentScopeEnum, TurnEventTypeEnum } from '@/utils/enums';
import { NotValid } from '@/utils/exceptions';

// ==========================================
// Contract between the agent engine and its tools
// ==========================================

export type OpeningResult = {
  chapterTitle: string;
  openingNarration: string;
  chapterSummary: string;
};

/** Asked for with end_chapter; the chapter closes after the turn is saved */
export type ChapterEndRequest = {
  nextChapterTitle: string;
  reason: string;
};

export type CreationKind = 'npc' | 'monster' | 'item' | 'quest' | 'faction' | 'spell' | 'lore' | 'area' | 'poi';

/** The campaign's style, for tools that generate content with the model */
export type CampaignSetting = { themePrompt: string; language: string };

// How many new things one run may invent, so a confused model cannot flood the campaign
const CREATION_LIMITS: Record<AgentScopeEnum, Record<CreationKind, number>> = {
  [AgentScopeEnum.OPENING]: { npc: 4, monster: 4, item: 8, quest: 2, faction: 0, spell: 0, lore: 0, area: 0, poi: 0 },
  // A new place costs two slow model calls to draw, so one per turn
  [AgentScopeEnum.TURN]: { npc: 3, monster: 3, item: 5, quest: 2, faction: 1, spell: 2, lore: 3, area: 1, poi: 1 },
};

/**
 * Everything one run of the agent knows about itself, plus what it changed.
 */
export class AgentToolContext {
  readonly events: TurnEvent[] = [];
  hasSceneChanged = false;
  openingResult: OpeningResult | null = null;
  /** Saved with the turn, so a check never exists without the words that asked for it */
  requestedCheck: RequestedCheck | null = null;
  chapterEnd: ChapterEndRequest | null = null;
  /** A fight the DM started; it begins once the reply is saved */
  requestedCombat: StartCombatDTO | null = null;
  /** Set by the turn before the agent runs */
  setting: CampaignSetting | null = null;
  /**
   * Tools whose full definition the model has, when the run defers tools (see toolSearch.ts).
   * Null: every tool is offered in full.
   */
  loadedToolNames: Set<string> | null = null;
  private readonly creationCounts = new Map<CreationKind, number>();

  constructor(
    readonly campaignId: number,
    readonly characterId: number,
    readonly turnNumber: number,
    readonly scope: AgentScopeEnum
  ) {}

  addEvent(type: TurnEventTypeEnum, data: Record<string, unknown>): void {
    this.events.push({ ...data, type });
  }

  markSceneChanged(): void {
    this.hasSceneChanged = true;
  }

  countCreation(kind: CreationKind): void {
    const used = this.creationCounts.get(kind) ?? 0;
    const limit = CREATION_LIMITS[this.scope][kind];

    if (used >= limit) {
      throw new NotValid(`You may only create ${limit} new ${kind}(s) right now. Use what already exists.`);
    }

    this.creationCounts.set(kind, used + 1);
  }
}

export interface AgentTool {
  name: string;
  /** Tells the model when to use the tool */
  description: string;
  scopes: AgentScopeEnum[];
  /** Offered in full from the start of a turn; the other tools are loaded with tool_search */
  alwaysLoad?: boolean;
  /** Extra words tool_search should find it by */
  searchHint?: string;
  parameters: z.ZodTypeAny;
  execute(args: unknown, context: AgentToolContext): Promise<unknown>;
}

type ToolDefinition<Schema extends z.ZodTypeAny> = Omit<AgentTool, 'parameters' | 'execute'> & {
  parameters: Schema;
  execute(args: z.output<Schema>, context: AgentToolContext): Promise<unknown>;
};

/** Gives `execute` the argument types of its schema. The engine validates before calling it. */
export const defineTool = <Schema extends z.ZodTypeAny>(tool: ToolDefinition<Schema>): AgentTool =>
  tool as unknown as AgentTool;

export const OPENING_AND_TURN: AgentScopeEnum[] = [AgentScopeEnum.OPENING, AgentScopeEnum.TURN];
export const TURN_ONLY: AgentScopeEnum[] = [AgentScopeEnum.TURN];
export const OPENING_ONLY: AgentScopeEnum[] = [AgentScopeEnum.OPENING];

// ==========================================
// Zod → JSON Schema, for the subset the tools use
// ==========================================

export function toJsonSchema(schema: z.ZodTypeAny): Record<string, unknown> {
  const definition = schema._def;
  const description = definition.description ? { description: definition.description } : {};

  switch (definition.typeName as z.ZodFirstPartyTypeKind) {
    case z.ZodFirstPartyTypeKind.ZodOptional:
    case z.ZodFirstPartyTypeKind.ZodNullable:
    case z.ZodFirstPartyTypeKind.ZodDefault:
      return { ...toJsonSchema(definition.innerType), ...description };
    // preprocess / refine: the model is told about the value the schema ends up checking
    case z.ZodFirstPartyTypeKind.ZodEffects:
      return { ...toJsonSchema(definition.schema), ...description };
    case z.ZodFirstPartyTypeKind.ZodString:
      return { type: 'string', ...description };
    case z.ZodFirstPartyTypeKind.ZodNumber: {
      const isInteger = definition.checks.some((check: { kind: string }) => check.kind === 'int');
      return { type: isInteger ? 'integer' : 'number', ...description };
    }
    case z.ZodFirstPartyTypeKind.ZodBoolean:
      return { type: 'boolean', ...description };
    case z.ZodFirstPartyTypeKind.ZodEnum:
      return { type: 'string', enum: definition.values, ...description };
    case z.ZodFirstPartyTypeKind.ZodNativeEnum:
      return { type: 'string', enum: Object.values(definition.values), ...description };
    case z.ZodFirstPartyTypeKind.ZodArray:
      return { type: 'array', items: toJsonSchema(definition.type), ...description };
    case z.ZodFirstPartyTypeKind.ZodObject: {
      const shape = (schema as z.AnyZodObject).shape as Record<string, z.ZodTypeAny>;
      return {
        type: 'object',
        properties: Object.fromEntries(Object.entries(shape).map(([key, value]) => [key, toJsonSchema(value)])),
        required: Object.keys(shape).filter((key) => !shape[key].isOptional()),
        additionalProperties: false,
        ...description,
      };
    }
    default:
      throw new Error(`Unsupported tool parameter type: ${definition.typeName}`);
  }
}
