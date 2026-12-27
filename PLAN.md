# Play Page — Implementation Plan

Status (2026-12-09): **Phases 1–4 completed, Phase 5 partly built**: character menu (§7a), quest log and new places (§9b);
**ability checks and saving throws built** (§9, Phases A and B); **chapters & memory built** (§9a). Everything still to do is collected in **§10 Pending tasks** at the bottom.
Progress, known gaps and differences are in §7; decisions in §8. §1–§6 are the design as approved, so where they disagree with §7, §7 describes the code.
Builds on `PRD.md`, `RAW.md` and `TDD.md` §3/§5/§7.

---

## 0. Starting point (before Phase 1)

| Area | State |
|---|---|
| Campaign generation | Done: world, map, areas, POIs (ASCII grid + `tile_display`), factions, classes, races, NPCs (placed in POIs with `{x,y}`), items, spells, lore. **Not generated:** monsters, quests. |
| Character creation | Done: `POST /character/campaign/:campaignId` (sync, one transaction) + random draft + review step. |
| Game state | `campaign_game_state` row created at generation with `current_poi_id = null`, `position = null`, `chapter_summary = null`, `mode = narrative`. No chapter row exists yet. |
| Play page | Placeholder: shows character stats + "coming soon". |
| AI provider | `chat()` and `chatJSON()` only. **No tool calling, no embeddings.** |
| Models without repository/service | monster, monster_instance, poi_item, poi_monster_instance, inventory, character_stat_modifier, character_effect_modifier, conversation, chapter. |
| DB | pgvector enabled, `chapters.narrative_summary_embedding vector(1536)` exists. |
| Reusable UI | `POIMapCanvas` (renders a POI grid with tile display), SSE progress pattern (`sseManager`, `CampaignForgeProgress`). |

---

## 1. Key decision: campaign start ("Begin the Adventure")

When the player begins, the DM must: pick the starting POI + player position, place/relocate relevant NPCs,
spawn monsters if the story needs them, place items, give starting gear/coin, apply starting modifiers,
set time & weather, optionally seed a quest hook, open chapter 1, and write the opening narration.

### Options

| | A. Inside the normal agentic turn loop | B. Its own one-shot generator (JSON pipeline) | **C. Own entry point, same agent engine (chosen)** |
|---|---|---|---|
| How | First "turn" is a hidden system message: "start the campaign" | Like campaign generation: one or more `chatJSON` calls → validate → bulk insert | `CampaignStartOrchestration` runs the same tool loop as a turn, but with an opening prompt, an opening toolset, and a required `finish_opening` tool call |
| Reuses tools | Yes | No — duplicates every write path (place NPC, spawn monster, give item…) | Yes |
| Guarantees (location set, chapter created) | Weak — model may forget to move the player | Strong (schema) | Strong — engine rejects `finish_opening` until required state exists, and checks again after the loop |
| Long running / progress UI | Blocks a normal request | Async + SSE | Async + SSE (each tool call = a progress line: "Placing Mira at the docks…") |
| Retry if it fails | Messy (half a turn saved) | Clean | Clean: idempotent via `game_state.status` |

**Why C:** it is the agentic loop (so every tool written for it is a tool the DM uses later, and vice versa —
no second implementation of "spawn monster"), but it runs as a background process with its own prompt,
stricter completion contract and progress stream, because it is longer (many tool calls), runs once, and must
leave the game in a valid state.

### Flow

```
Review page → "Begin the Adventure"
  → POST /character/campaign/:id                       (unchanged, sync, transactional)
  → navigate /campaigns/:id/play
Play page loads → GET /play/campaign/:id/state
  status = not_started | start_failed → POST /play/campaign/:id/start → { processId }
  status = starting                    → reconnect to SSE with the active processId
  status = active                      → load scene + conversation, play
SSE: step events ("Choosing where your story begins…", "Placing NPCs…") → complete → load scene & first message
```

Triggering start from the play page (not the create page) means a refresh, a closed tab or a failed start all
recover the same way.

### Opening engine contract

- Toolset: read tools + the "setup" write tools (marked **O** in §3).
- Required before `finish_opening` is accepted: `current_poi_id` set, player position on a walkable tile,
  `in_game_time` and `in_game_weather` set.
- `finish_opening({ chapterTitle, openingNarration, chapterSummary })` → creates chapter 1, stores the opening
  narration as the first `assistant` conversation (turn 0), sets `status = active`.
- Starting gear / coin is granted **directly** (source `starting`), not through the confirmation modal.
- Iteration cap (e.g. 25 tool rounds). On failure: `status = start_failed`, error SSE event, player can retry.
  Writes done so far stay (they are valid world facts); a retry's prompt includes "already placed: …".

---

## 2. Agent engine (shared by opening and turns)

### 2.1 Provider changes (`provider/aiProvider.ts`)

- `chatWithTools(messages, tools, options) → { content: string | null, toolCalls: AIToolCall[] }`
  — OpenAI function calling, same concurrency limiter, `tool` role messages supported in `AIChatMessage`.
- `embed(text) → number[]` (1536 dims, matches the existing column) — needed in Phase 4.
- Separate model env var for the DM: `OPENAI_AGENT_MODEL` (tool calling quality matters more than for bulk generation).

### 2.2 Tool definition

```ts
interface AgentTool<TArgs> {
  name: string;                       // snake_case, e.g. 'spawn_monster'
  description: string;                // when to use it — this is the DM's manual
  parameters: ZodSchema<TArgs>;       // validated before execute; converted to JSON Schema for OpenAI
  scopes: AgentScopeEnum[];           // OPENING | TURN
  execute(args: TArgs, context: AgentToolContext): Promise<AgentToolResult>;
}

interface AgentToolContext { campaignId: number; characterId: number; turnNumber: number; events: TurnEventCollector; }
interface AgentToolResult { ok: boolean; data?: unknown; error?: string; }   // errors go back to the model, never thrown out of the loop
```

- Tools sit at the **orchestration level** (they combine services: e.g. `spawn_monster` touches monster +
  monster_instance + poi_monster_instance). Location: `orchestration/agent/tools/{group}Tools.ts`, registry
  built in `orchestration/index.ts` with services injected.
- Each write tool runs in **its own short transaction**. We do not hold one DB transaction across LLM calls.
- Every ID argument is checked to belong to the campaign. Positions are checked against the POI grid
  (in bounds, tile kind `floor` or `door`, not occupied).
- Write tools push a **turn event** (see §2.4) so the client learns what changed without diffing.
- Guard rails: max creations per turn (e.g. 3 NPCs, 3 monsters, 5 items), max tool rounds per turn (10).

### 2.3 Turn loop (`PlayOrchestration.processTurn`)

1. Lock: reject if `game_state.turn_in_progress` (409) — one turn per campaign at a time.
2. Build context (TDD §3.3): instructions, campaign context (world, currency, party level, time, weather),
   chapter summary, scene state (POI + area path + nearby POIs + NPCs with relationship + visible monsters +
   items + player effective stats/HP/conditions/modifiers), last N conversations, and the **player actions
   since the last turn** (§2.5).
3. Tool loop with `chatWithTools` until a text answer or the round cap.
4. Post-turn (same request, after the narrative is ready):
   save user + assistant conversation (with events in `metadata`), mark the player actions used by this turn
   (`turn_number`), decrement modifier and condition TTLs and delete expired ones,
   append to chapter summary (cheap LLM call), handle `end_chapter` if it was called.
5. Release lock (in `finally`).

### 2.4 Turn result (what the client receives)

```jsonc
{
  "turnNumber": 16,
  "narration": "Grella slides two vials across the counter…",
  "events": [
    { "type": "moved", "poiId": 12, "poiName": "Grella's Emporium" },
    { "type": "npc_met", "npcId": 4, "name": "Grella Ironbark" },
    { "type": "item_grant", "grantId": 31, "items": [{ "itemId": 9, "name": "Healing Potion", "count": 2, "rarity": "common" }], "cost": 100, "source": "purchase" },
    { "type": "quest_offer", "questId": 7, "name": "Rats in the Cellar" },
    { "type": "modifier_added", "label": "Blessed", "modifier": "ac", "value": 1, "ttl": 10 },
    { "type": "hp_changed", "hp": 9, "maxHp": 12 },
    { "type": "time_changed", "inGameTime": "Dusk, day 2", "inGameWeather": "Light rain" },
    { "type": "chapter_ended", "chapterNumber": 1, "title": "Smoke over Varn" }
  ],
  "sceneChanged": true        // client refetches GET /scene
}
```

v1 returns this as plain JSON (TDD §5.3). Streaming over SSE (tool activity lines + narration tokens) comes
in Phase 5 — the engine already emits events, so only the transport changes.

### 2.5 Player actions (outside the chat)

Some things the player does without typing — accepting or declining item offers and quests now; later
equip/unequip, use an item from the inventory, prepare a spell. They must be saved and must reach the DM.

- Stored in the `player_actions` table (§4), one row per action, with `turn_number = null` until a turn uses it.
- The next turn's context gets a "Since your last message the player:" block built from the unused actions.
  After the turn they are stamped with that `turn_number`, so they are never sent twice.
- The chat shows them as small grey lines between messages.
- The opening and agent tools do **not** write player actions — only the player's own UI actions do.

**Movement is by chat only** (decision 6). The player says where they go; the DM calls `set_player_position`
(same POI) or `move_player` (another POI). The map is display only.

---

## 3. Tool catalog

Legend: **R** read · **W** write · **O** available to the opening · Phase = when it ships (§6).
New compared to `RAW.md` is marked ★.

### World & location
| Tool | | Does | O | Phase |
|---|---|---|---|---|
| `get_area_list` | R | Areas by parent/depth/name | ✓ | 2 |
| `get_poi_list` | R | POIs by area/name, with short description | ✓ | 2 |
| `get_poi_detail` ★ | R | One POI: description, legend (symbol meanings), walkable tiles summary, occupants | ✓ | 2 |
| `move_player` ★ | W | Set `current_poi_id` + player position (validated tile). Emits `moved` | ✓ | 2 |
| `set_player_position` ★ | W | Move within the current POI | ✓ | 3 |
| `update_poi` | W | Update description/state text (e.g. "the gate is now broken") |  | 3 |
| `create_area` / `create_poi` | W | New places. `create_poi` needs the ASCII + tile-display generators (slow nested LLM calls) → run them inline but cap at 1 per turn |  | 5 |

Event types emitted by write tools: `moved`, `npc_met`, `item_grant`, `items_removed`, `balance_changed`,
`quest_offer`, `quest_updated`, `modifier_added`, `modifier_removed`, `condition_added`, `condition_removed`,
`hp_changed`, `resource_changed`, `time_changed`, `chapter_ended`.

### NPCs
| Tool | | Does | O | Phase |
|---|---|---|---|---|
| `get_npc_list` | R | Filter by POI/name/faction; includes relationship with the player | ✓ | 2 |
| `get_npc_detail` ★ | R | Full profile + memory + relationship tags | ✓ | 2 |
| `place_npc` ★ | W | Put/move an NPC into a POI at a position (`poi_npcs`) | ✓ | 2 |
| `create_npc` | W | Agent supplies the full profile (validated with the generation Zod schema — no nested LLM call) | ✓ | 3 |
| `update_npc_memory` | W | Append an interaction memory |  | 3 |
| `update_npc_relationship` ★ | W | Relationship level, tags (`owes favor`…), sets `firstMetChapterId` on first meeting. Emits `npc_met` |  | 3 |
| `update_npc_status` | W | `status` (alive/dead/missing/…) and combat HP if a profile exists |  | 3 |
| `recruit_companion` / `dismiss_companion` | W | Max 3, requires combat profile |  | 5 |

### Monsters (on demand only — campaign generation does not create any; the DM creates them when the story needs them)
| Tool | | Does | O | Phase |
|---|---|---|---|---|
| `get_monster_list` | R | Templates by name/type/CR | ✓ | 2 |
| `create_monster` | W | New template, agent-supplied stat block (Zod) | ✓ | 2 |
| `spawn_monster` ★ | W | Create `monster_instance` (+ HP within min/max) and place it in a POI | ✓ | 2 |
| `update_monster_instance` ★ | W | HP / status (dead, fled, unconscious) / move |  | 3 |

### Items, inventory & currency
| Tool | | Does | O | Phase |
|---|---|---|---|---|
| `get_item_list` | R | Filter type/rarity/cost/name | ✓ | 2 |
| `create_item` | W | Agent-supplied item (Zod, same as generation) | ✓ | 2 |
| `place_item` ★ | W | Put an item in the POI (`poi_items`: hidden, container, position) | ✓ | 2 |
| `give_starting_items` ★ | W | Opening only: inventory + balance directly, source `starting` | ✓ | 2 |
| `offer_items` ★ | W | Creates a **pending item grant** (loot / purchase with cost / reward). Emits `item_grant`. Player confirms in the modal |  | 3 |
| `take_items` ★ | W | Remove/consume from inventory (sold, used, stolen) |  | 3 |
| `adjust_balance` ★ | W | Add/remove currency (rewards, fines). Purchases go through `offer_items` so cost is only paid on accept |  | 3 |
| `get_character_inventory` ★ | R | What the player carries / has equipped |  | 3 |

### Character state ★ (from RAW notes on modifiers)
| Tool | | Does | O | Phase |
|---|---|---|---|---|
| `get_character_sheet` | R | Effective stats (base + flat + override), HP, conditions, modifiers, resources, recent player actions | ✓ | 2 |
| `add_stat_modifier` | W | `character_stat_modifier` (source `effect`, flat/override, optional ttl in turns, label). Emits `modifier_added` | ✓ | 2 |
| `remove_stat_modifier` | W | By id/label |  | 3 |
| `add_effect_modifier` | W | Immunity / resistance / vulnerability / condition immunity | ✓ | 2 |
| `remove_effect_modifier` | W | |  | 3 |
| `add_condition` | W | `character_conditions` (poisoned, frightened, …, or `custom` with a label), optional ttl. Rejected if the character has a matching condition immunity. Emits `condition_added` | ✓ | 2 |
| `remove_condition` | W | By condition/label. Emits `condition_removed` |  | 3 |
| `change_hp` | W | Damage / heal, clamped 0..effective max HP. Emits `hp_changed` |  | 3 |
| `spend_resource` / `restore_resource` | W | Class/race resources (e.g. Ki, Rage) |  | 3 |

### Spells, quests, lore, factions, reference
| Tool | | Does | O | Phase |
|---|---|---|---|---|
| `get_spell_list` / `create_spell` | R/W | | | 3 |
| `get_quest_list` | R | Status/difficulty/tag filters (quests are on demand too — none exist until the DM creates them) | ✓ | 2 |
| `create_quest` | W | | ✓ | 2 |
| `offer_quest` ★ | W | Emits `quest_offer` → player accepts (→ `in_progress`) or declines |  | 3 |
| `update_quest` | W | Status / details |  | 3 |
| `get_lore_list` / `create_lore` | R/W | | ✓ (read) | 3 |
| `get_related_lore` | R | RAG over lore |  | 4 |
| `get_faction_list` / `update_faction` / `create_faction` | R/W | Reputation & influence toward player |  | 3 |
| `get_class_list` / `get_race_list` | R | | ✓ | 2 |

### Game flow ★
| Tool | | Does | O | Phase |
|---|---|---|---|---|
| `set_time_and_weather` | W | `in_game_time` / `in_game_weather`. Emits `time_changed` | ✓ | 2 |
| `finish_opening` | W | Opening only — see §1 | ✓ | 2 |
| `end_chapter` | W | Title + final summary + decisions + related ids → store chapter, embedding, open next chapter |  | 4 |
| `recall_past_events` | R | RAG over chapter summaries |  | 4 |

---

## 4. Database changes (migrations)

| Table | Change | Why |
|---|---|---|
| `campaign_game_state` | + `status` (`not_started` \| `starting` \| `active` \| `start_failed`), + `start_process_id`, + `turn_in_progress` bool, + `current_chapter_id` FK | Opening idempotency, turn lock, chapter link |
| `conversations` | + `metadata` JSONB (events of that turn) | Replaying event chips when history loads |
| `item_grants` (new) | `id, campaign_id, character_id, turn_number, source, items JSONB [{itemId,count}], cost int, status pending\|accepted\|declined, resolved_at` | Confirmation modal (US-011); cost charged on accept |
| `npcs` | + `status` (default `alive`) | `update_npc_status` |
| `character_stat_modifiers` | + `label` (e.g. "Blessed") | Show the player *why* a stat changed |
| `character_effect_modifiers` | + `source`, `label`, `ttl` | Same lifecycle as stat modifiers (temporary resistances) |
| `quests` | (none — offer = response event; `open` → `in_progress` on accept) | |
| `character_conditions` (new) | `id, character_id, condition` (`blinded`, `charmed`, `deafened`, `exhaustion`, `frightened`, `grappled`, `incapacitated`, `invisible`, `paralyzed`, `petrified`, `poisoned`, `prone`, `restrained`, `stunned`, `unconscious`, `custom`), `label` (required for `custom`), `description`, `level` (exhaustion only), `source`, `ttl` (turns, nullable), `created_at` | Conditions are states, not stat numbers — they don't fit the modifier tables. `condition_immunities` effect modifiers block matching conditions |
| `player_actions` (new) | `id, campaign_id, character_id, type` (accept/decline items or quest; later `equip`, `unequip`, `use_item`, `prepare_spell`), `payload` JSONB, `turn_number` (nullable = not yet seen by the DM), `created_at` | Player actions outside the chat reach the DM (§2.5) and show in history |

Positions stay as stored today: `poi_npcs.position` JSON `{x,y}` string, `game_state.position`
array `[{ object: 'player'|'companion', objectId, position: {x,y} }]`. Use the same `{x,y}` JSON for
`poi_items.position` and `poi_monster_instances.position`.

New backend pieces (per backend architecture): repositories for monster, monsterInstance, poiItem,
poiMonsterInstance, inventory, characterStatModifier, characterEffectModifier, characterCondition,
conversation, chapter, itemGrant, playerAction;
services `monster`, `scene` (assembles current POI view, walkability checks), `conversation`,
`chapter`, `characterState` (effective stats, HP, modifiers, conditions, inventory), `playerAction`; `PlayOrchestration` (start, turn, grants), `AgentEngine` +
tool registry; prompts `DM_OPENING.md`, `DM_TURN.md`, `UPDATE_CHAPTER_SUMMARY.md`.

---

## 5. REST API

Same envelope and auth as today; routes follow the existing `/{resource}/campaign/:campaignId` style.

### Play (new `playRoutes`)
| Method | Endpoint | Does | Phase |
|---|---|---|---|
| `GET` | `/play/campaign/:campaignId/state` | status, mode, partyLevel, time, weather, chapter `{number,title}`, location `{poi, areaPath[]}`, activeStartProcessId | 2 |
| `POST` | `/play/campaign/:campaignId/start` | Starts the opening (idempotent). 202 `{processId}`; 409 if already active; 400 if no character | 2 |
| `GET` | `/play/campaign/:campaignId/start/progress/:processId` | SSE: step / complete / error (same event shape as campaign generation) | 2 |
| `GET` | `/play/campaign/:campaignId/scene` | Current POI: `grid`, `tileDisplay`, `legend`, `tokens[]` (`player`, `npc`, `monster`, `item` — id, name, x, y, extra), `nearbyPois[]` | 2 |
| `GET` | `/play/campaign/:campaignId/conversations?beforeTurn=&limit=` | Paginated history incl. `metadata.events` and the player actions between messages | 2 |
| `POST` | `/play/campaign/:campaignId/turn` | `{ message }` (1..2000 chars) → turn result §2.4. 409 if a turn is running or status ≠ active | 3 |
| `GET` | `/play/campaign/:campaignId/grants?status=pending` | Pending item grants (modal survives a refresh) | 3 |
| `POST` | `/play/campaign/:campaignId/grants/:grantId/accept` | Adds to inventory, charges cost (400 if not enough balance) | 3 |
| `POST` | `/play/campaign/:campaignId/grants/:grantId/decline` | Marks declined; next turn's context mentions it | 3 |

### Quests
| Method | Endpoint | Does | Phase |
|---|---|---|---|
| `GET` | `/quest/campaign/:campaignId?status=` | Quest log | 3 |
| `POST` | `/quest/campaign/:campaignId/:questId/accept` · `/decline` | Quest offer modal | 3 |

### Character panels (Phase 5, TDD §5.2)
`GET /character/campaign/:campaignId/sheet` (effective stats + breakdown) · `/inventory` · `/equipment` ·
`PUT /character/campaign/:campaignId/equipment/:inventoryId` (equip → creates stat modifiers from item bonuses, FR-051) ·
`/spells` + `PUT …/spells/:spellId/prepare` · `/features` · `/resources` · `GET /chapter/campaign/:campaignId`.

---

## 6. Frontend (play page)

### 6.1 Layout

```
┌──────────────────────────────────────────────────────────────────────────┐
│ ← Back   Campaign name · Kingdom › Duchy › Grella's Emporium             │
│          Dusk, day 2 · Light rain   Kaelen HP 9/12 AC 13 [Poisoned] [Sheet]│
├───────────────────────────────────────────┬──────────────────────────────┤
│ Chapter 1 — Smoke over Varn               │  ┌────── POI map ─────────┐  │
│                                           │  │ tiles + tokens          │  │
│  DM: The bell above the door chimes…      │  │  @ you  ● NPC  ▲ monster│  │
│     [+ Blessed: AC +1 (10 turns)]  ← chip │  └─────────────────────────┘  │
│  You: I ask Grella what she sells.        │  Here: Grella (friendly)     │
│  DM: …                                    │        Rat ×2 (hostile)      │
│     [Items offered → Review]       ← chip │  Nearby: Docks, Old Chapel   │
│                                           │                              │
│ [ What do you do?                 ] Send  │                              │
└───────────────────────────────────────────┴──────────────────────────────┘
Only the current POI is shown (no world/area view). The map is display only; movement is asked for in chat.
Mobile: map collapses into a toggle above the chat.
The play page has no app sidebar; "Back to Campaign" is the way out (also shown while the opening is generating).
The play map draws grid lines with column letters and row numbers (C4 is `x=2, y=3`). The DM context carries the
same names, so the player can ask to walk to a square. The campaign detail map is not gridded.
Both maps are a fixed viewport: drag to move, wheel or pinch to zoom (arrow keys, `+`, `-`, `0` from the keyboard),
with a "Fit map" button once the view has changed (`utils/mapCamera.ts`, `hooks/campaign/detail/useMapCamera.ts`).
The view resets when the player moves to another POI and does not follow the player token.
Before status = active: full-page "Your story is being prepared" progress (reuse forge progress look).
```

### 6.2 Files (logic in hooks, per frontend architecture)

| UI | Hook | Responsibility |
|---|---|---|
| `pages/CampaignPlay.tsx` | `hooks/play/useCampaignPlay.ts` | Load state/scene/history, trigger start, own messages, send turn, apply events, pending grant/quest state |
| `components/play/PlayHeaderBar.tsx` | — (presentational) | Location breadcrumb, time/weather, HP/AC |
| `components/play/PlayOpeningProgress.tsx` | `hooks/play/usePlayOpeningProgress.ts` | SSE connection, step list, retry on failure |
| `components/play/PlayChatPanel.tsx` | `hooks/play/usePlayChatPanel.ts` | Input text, Enter-to-send, auto-scroll, load older on scroll top |
| `components/play/PlayMessage.tsx` | — | One message (markdown) + its event chips |
| `components/play/PlayActionLine.tsx` | — | Grey line for a player action ("You accept Iron Sword.") |
| `components/play/PlayEventChip.tsx` | — | Renders one turn event |
| `components/play/PlaySceneMap.tsx` | `hooks/play/usePlaySceneMap.ts` | Reuse `POIMapCanvas` + token overlay layer, hover/selected token (display only) |
| `components/play/PlaySceneOccupants.tsx` | — | Who/what is here, nearby POIs |
| `components/play/ItemGrantModal.tsx` | `hooks/play/useItemGrantModal.ts` | Accept/decline (callbacks from page hook) |
| `components/play/QuestOfferModal.tsx` | `hooks/play/useQuestOfferModal.ts` | Accept/decline |
| `api/playApi.ts`, `models/playInterfaces.ts`, `campaignPlay.*` i18n keys | | |

**Map reuse:** `POIMapCanvas` already draws the POI on a canvas in an animation loop (`drawPoiFrame`) with
zoom, scrolling and hover-tile tracking. Extend it with an optional `tokens` prop, drawn in the same loop right
after `drawPoiFrame` so they stay aligned at every zoom level. The campaign detail page passes none, so it
behaves as before.

Sending a turn: optimistic user bubble → "The DM is thinking…" bubble → replace with narration + chips →
refetch scene if `sceneChanged` → open the grant/quest modal if an event asks for it. Input is
disabled while a turn runs.

---

## 7. Phases

| Phase | Scope | Status |
|---|---|---|
| 1. **Foundations** | Provider tool calling, agent engine + tool registry, missing repositories/services, migrations in §4 (incl. `character_conditions`, `player_actions`), monster service | ✅ Completed |
| 2. **Opening + play page without turns** | Opening tools (**O**), `start` + SSE, `state`, `scene`, `conversations`; play page shows progress → map with tokens → opening narration | ✅ Completed (gaps in §7.2) |
| 3. **Turn loop** | `POST /turn`, remaining Phase-3 tools, events, chat UI, item grant + quest offer modals, chapter summary, modifier TTL | ✅ Completed (gaps in §7.2) |
| 4. **Chapters & memory** | `end_chapter`, embeddings (`embed()`), `recall_past_events`, `get_related_lore` | ✅ Completed 2026-12-08 (§9a) |
| 5. **Character panels & extras** | ~~Sheet/inventory/equipment/spells/features/resources panels, equip → modifiers~~ (done, §7a); ~~quest log panel~~, ~~`create_area`/`create_poi`~~ (done, §9b); companions, turn streaming over SSE | 🟨 Partly built |

### 7.1 How "completed" was verified

- Server type-check and client build pass.
- Migrations 043–049 were run against a throwaway database; the play API was tested end to end there, and the
  play page was clicked through in a headless browser.
- **The model was a script in all of these tests.** The DM prompts and tool descriptions have not been tried
  with a real LLM yet.
- Existing databases still need `npm run db:migrate` in `server/`.

### 7.2 Gaps left in Phases 1–3

Tools:
- `create_npc`, `set_player_position`, `get_lore_list` are turn-only; §3 also lists them for the opening.
- `update_monster_instance` changes HP and status but cannot move the creature (left that way on purpose: monsters
  stay where the fight is).
- `update_npc_status` changes status only, not combat-profile HP.
- List tools have fewer filters than §3: `get_area_list` none; `get_poi_list` area only; `get_npc_list` and
  `get_monster_list` text search only; `get_item_list` type and search; `get_quest_list` status only.
- `get_character_sheet` does not include recent player actions (the turn context does).

Play page:
- Hovering a tile names it and describes who and what stands there (player, people, creatures, visible items): only what the character can see, so no exact monster HP or AC and no hidden items. Clicking a person, creature or item (on the map or in the "Here" list) opens a side panel with what the character can tell about it; NPC backstory, personality and memories and monster stat blocks are not sent. No selected state on the map token.
- Map orientation (2026-12-06): the map header names the place and its area path; a full-screen button (Esc leaves) shows the map
  larger with the "Here" list and the place panel beside it. A "Where you are" card replaces the old "Nearby" line:
  the areas above, the current area's places with their written location (`descriptive_location`), and the
  neighbouring areas. The scene response has `surroundings`; the DM context lists nearby places with their
  location text, and DM_TURN asks for compass directions that match it.
- History is lazy loaded: the newest 30 messages first, earlier pages when the reader scrolls near the top (the button stays as a retry and keyboard fallback). Loaded messages are not virtualised. Migration 052 indexes `conversations (campaign_id, turn_number, id)`, `poi_npcs (npc_id)` and `poi_monster_instances (monster_instance_id)`.

### 7.3 Differences from the design above

| Section | Design | Built |
|---|---|---|
| §2.1 | Function calling in `chatWithTools` | Uses `/v1/responses` (reasoning models refuse tools on chat completions); other calls still use chat completions |
| §2.2, §2.5 | Walkable = `floor`, `door` | `floor`, `door`, `vegetation`; items may also lie on object tiles |
| §2.3, §4 | `turn_in_progress` bool | `turn_started_at` timestamp; a lock older than 5 minutes is ignored. |
| §4 | `item_grants` columns | Also `poi_id`, so accepted loot is removed from that place |
| §5 | 400 for no character, unreachable tile, not enough balance | 422 (400 is only for a malformed body); model failure with nothing changed is 502 |
| §5 | `state` fields | Also `character`, `currencyName`, `turnInProgress` |
| §6.1 | `[Sheet]` button in the header | Not shown until Phase 5 |
| §6.2 | Messages rendered as markdown | Plain text (the client has no markdown library; prompts ask for plain prose) |

---

## 7a. Character menu (from Phase 5, built 2026-12-04)

A **Character** button in the play header opens a drawer with four tabs. Everything comes from one call,
`GET /play/campaign/:campaignId/character`, and every change returns the refreshed menu.

| Tab | Shows | Player can |
|---|---|---|
| Sheet | Name, race, class, level, alignment, HP/AC/speed, ability scores (base → effective), skills with modifiers, languages, conditions, active modifiers and effects, money, persona | — |
| Inventory | Equipment slots, then the bag: everything carried, worn items marked "Equipped · slot" (type, rarity, count, bonuses, armor/weapon properties, description). An info icon beside each name shows all item details | Equip / unequip |
| Progression | Class features by level (unlocked or upcoming), race traits, class resources, proficiency bonus, spellcasting progression | — |
| Spellbook | Spellcasting ability, save DC, attack bonus, slots (used/available), cantrips and spells | Prepare / unprepare (prepared casters only, up to the limit) |

"Active spells" means the prepared spells (decision 7).

**Equipment rules**
- Slots are exactly the `equipSlot` values of `GENERATE_ITEM_DETAILED.md`: `armor`, `head`, `neck`, `back`, `legs`,
  `belt`, `ring`, `feet`, `gloves`, `ammunition`, `left_hand`, `right_hand`, `two_handed`, and `hand`, which takes
  the right hand, else the left. `two_handed` holds both the right and the left hand. Items without a slot cannot
  be equipped. The DM's `create_item` gives weapons `hand` and armor `armor` when it sets none, as that prompt does.
- Equipping into an occupied slot unequips what was there. One item of a stack is equipped (ammunition: the
  whole stack); unequipping merges it back into the stack.
- Stored in a new `inventory.equipped_slot` column (migration 050); `equipped` is kept in sync.
- Bonuses: the item's `flat_bonus` / `override_bonus` become `character_stat_modifiers` with source `equipment`
  and `source_slug = inventory:{id}`, removed on unequip or when the item leaves the inventory. `hp` is read as `max_hp`.
- AC (decision 8): with armor equipped, base AC = armor `ac` + DEX modifier, no category caps; without armor,
  the character's unarmored AC. Flat and override `ac` bonuses (e.g. a shield) apply on top.
- Equip / unequip / prepare are free, instant, blocked while a turn runs, and saved as player actions, so the
  DM reads them in the next turn ("equipped Chain Mail"). The turn context also marks equipped items and lists
  prepared spells and slots.

**Starting slots (changed 2026-12-07)** — every caster starts at level 1 with two 1st-level slots (pact magic one),
as in the 2024 rules and as the generated classes describe Spellcasting. Half and third casters used to start
with none (2014 rule), which left them at "Prepared 0/0". Known casters with slots know at least 1 spell. Existing
half/third casters are not repaired (no backfill, by decision). The class prompt puts Spellcasting at level 1 for
every caster.

**Spell slots** — the DM spends them with `use_spell_slot { level, spellId? }` (the spell must be prepared and at
or below the slot level; cantrips need none; no slot left → refused) and returns them with
`restore_spell_slots { level?, amount? }` (no level = long rest, all slots). Both show as chips in the chat and
in the Spellbook tab.

**API**
| Method | Endpoint | Does |
|---|---|---|
| `GET` | `/play/campaign/:campaignId/character` | `{ sheet, equipment, inventory, progression, spellbook }` |
| `POST` | `/play/campaign/:campaignId/inventory/:inventoryId/equip` | Body `{ slot? }` (`right_hand` / `left_hand` for a `hand` item). 422 not equippable |
| `POST` | `/play/campaign/:campaignId/inventory/:inventoryId/unequip` | |
| `POST` | `/play/campaign/:campaignId/spells/:spellId/prepare` | Body `{ isPrepared }`. 422 over the limit or not a prepared caster |

---

## 8. Decisions

| # | Question | Decision |
|---|---|---|
| 1 | How the campaign starts | Option C: own entry point (`POST /play/.../start`, background + SSE), same agent engine and tools (§1) |
| 2 | Turn transport | Plain JSON in v1; SSE streaming in Phase 5 (§2.4) |
| 3 | Map scope | Current POI only (§6.1) |
| 4 | Conditions | New `character_conditions` table + `add_condition` / `remove_condition` tools (§3, §4) |
| 5 | Monsters & quests at generation | No — on demand only, created by the DM when the story needs them |
| 6 | Movement | **Chat only** (changed 2026-12-04; click-to-move was built, then removed). The DM moves the player with `set_player_position` / `move_player` |
| 7 | Spellbook "active spells" | The prepared spells; prepared casters toggle them (§7a) |
| 8 | Armor AC | Armor `ac` + DEX modifier, item bonuses on top, no D&D category caps (§7a) |
| 9 | Ability checks | DM asks with `request_check`, the player clicks Roll, the server rolls; DC shown after the roll; outcome tiers from the margin (§9) |
| 10 | Chapters | The DM ends them with `end_chapter`; only a soft reminder after 40 turns, never a forced end. Recap divider + Chapters journal; vector search over chapters and lore (§9a) |

---

## 9. Ability checks & dice (Phase A built 2026-12-05, Phase B built 2026-12-07)

### 9.1 How it plays

1. The player writes "I search the shelves". The DM decides the outcome is uncertain and calls `request_check`
   (Perception, DC 15). It narrates only the attempt ("You run your fingers along the dusty shelves…") and stops.
2. The chat shows a **check card**: skill, ability, the player's bonus and where it comes from, the reason, and
   advantage/disadvantage if any. The DC is **not** shown yet. The message box is locked until the player rolls.
3. The player clicks **Roll d20**. The **server** rolls (so the result cannot be faked), stores it, and immediately
   runs a DM turn with the result as input. The card flips to show the dice, total, DC and outcome; the DM's
   continuation appears below it.

One check per turn. Each check costs one extra DM call (and one chapter-summary update).

### 9.2 Rules

**Modifier** = ability modifier (effective stats, so equipped items and stat modifiers count)
+ proficiency bonus if the skill is proficient. Same numbers the character sheet shows.

**Kinds**
| Kind | Example | Proficiency |
|---|---|---|
| Skill check | Perception, Athletics, History | From the character's skills |
| Ability check | Raw Strength to force a door | Never |
| Saving throw | Dexterity save against a trap | **Phase B** (built, §9.7) |

**Advantage / disadvantage** is about circumstances, not the result: roll **two** d20s and keep the higher
(advantage) or the lower (disadvantage). Help from an ally, a good tool or a clever plan gives advantage;
darkness, haste or a condition gives disadvantage. Both at once cancel out. The DM chooses it in `request_check`;
the server adds disadvantage on its own for `poisoned` and `frightened` (and `exhaustion`) on ability and skill
checks, as in D&D 5e.

**DC guidance for the DM**: 5 very easy · 10 easy · 15 medium · 20 hard · 25 very hard · 30 nearly impossible.
The DM should not ask for a roll when failure is impossible or uninteresting, or success impossible.

**Degree of success** (how good the result is, from the margin against the DC). D&D itself only has pass/fail
for checks; the tiers below are a common table rule so the DM can react differently to a 15 and a 25:

| Outcome | When | DM should narrate |
|---|---|---|
| `critical_success` | Natural 20 | Best possible result, plus something extra |
| `great_success` | Total ≥ DC + 5 | Clean success with extra detail or advantage |
| `success` | DC ≤ total < DC + 5 | Succeeds |
| `near_miss` | DC − 5 < total < DC | Fails, or succeeds at a cost |
| `failure` | Total ≤ DC − 5 | Fails, maybe with a complication |
| `critical_failure` | Natural 1 | Fails and something goes wrong |

Natural 20 / 1 always win / lose (also a table rule, not 5e for checks). The DM receives the dice, modifier,
total, DC, margin and outcome.

### 9.3 Server

**Migration 053 `create-skill-checks`**
`id, campaign_id, character_id, turn_number (asked), kind skill|ability|save, skill nullable, ability,
dc int, mode normal|advantage|disadvantage, reason varchar(120) (player-facing, e.g. "Spot what is hidden"),
status pending|rolled, dice int[] , modifier int, total int, outcome, rolled_turn_number, created_at, rolled_at`.
Index `(campaign_id, status)`.

**Tool `request_check`** (turn only, at most once per turn): `kind, skill?, ability?, dc 1–30, mode, reason`.
Validates skill ↔ ability (from `constants/dndRules`), creates the pending row, emits a `check_requested` event
(no DC in it). Prompt `DM_TURN.md` gets a "Checks" rule: when to ask, DC table, narrate only the attempt
and end the turn, never decide the outcome yourself.

**Roll** — `POST /play/campaign/:id/checks/:checkId/roll` → `TurnOrchestration.rollCheck`:
same turn lock as `/turn`; in a transaction compute modifier + mode (DM's choice combined with conditions),
roll with `crypto.randomInt`, store the result; then run a normal DM turn whose input is the result
("[Perception check: rolled 14 (and 6, advantage) + 5 = 19 vs DC 15 — great_success by 4]"). That input is saved as
the player-side conversation message with `metadata.checkId`, so the chat draws it as the rolled card,
not as a speech bubble. Response = the usual `TurnResultReturn` plus the rolled check.

**Reading** — `GET /play/campaign/:id/checks/pending` (survives a reload), and rolled checks come with the
conversation page so old cards show their dice.

**DM context** also gets **passive Perception** (10 + Perception bonus), so the DM can notice things without
asking for a roll.

Layers: `skillCheck.repository` → `skillCheck.service` (rules: modifier, mode, outcome — pure functions, unit
testable) → `turnOrchestration.rollCheck` → `play.controller` → `playRoutes`.

### 9.4 Client

| UI | Hook | Notes |
|---|---|---|
| `components/play/PlayCheckCard.tsx` | `hooks/play/usePlayCheckCard.ts` | Pending: skill, ability, bonus breakdown, reason, adv/dis tag, Roll button. Rolled: dice (dropped die greyed), `+ modifier = total`, DC, outcome label and colour. Short roll animation (none with reduced motion) |
| `PlayChatPanel` | `usePlayChatPanel` | Renders cards in the timeline; input locked with "Roll the check to continue" while one is pending |
| `useCampaignPlay` | — | `pendingCheck`, `handleRollCheck` (appends the turn result like `handleSendMessage`) |

Strings in `en.json` under `campaignPlay.check.*` (outcome labels, kinds, advantage/disadvantage).

### 9.5 Phases

| Phase | Scope |
|---|---|
| **A** | Skill + raw ability checks, advantage/disadvantage, outcomes, roll endpoint, check card, passive Perception |
| **B** | Saving throws: `saving_throws` on classes (migration + class generation prompt), `save` kind. Backfill deferred |
| Later | Contested checks (player vs NPC), group checks, "don't try" button, expertise, Inspiration/Bardic dice |

### 9.6 As built (Phase A) — where it differs from 9.1–9.4

- **Two requests, not one.** `POST …/checks/:id/roll` rolls and returns at once, so the dice show immediately;
  `POST …/checks/:id/resolve` runs the DM turn. If that fails, the roll is kept and the card offers
  "Continue the story".
- The check is saved together with the DM turn that asked for it, so one never exists without the other. Migration
  053 has `result JSONB` (dice, bonus, mode, outcome) and `resolved_turn_number` instead of a status column, and
  allows one unresolved check per campaign.
- The rolled card is a snapshot in the `metadata.check` of the message that reports it, so history needs no extra query.
- Worn armor with `stealthDisadvantage` also gives disadvantage on Stealth.
- The rules are pure functions in `utils/checkRules.ts`; the card needs no hook.
- Verified with a scripted model. **Not yet tried with a real LLM** (does it ask at the right moments?).


### 9.7 As built (Phase B, saving throws)

- Migration 054 adds `classes.saving_throws` (JSONB, two ability keys). Class generation asks for exactly two
  different abilities, one of dex/con/wis and one of str/int/cha, and rejects anything else. Classes made before
  this have `null`: no save proficiencies (no backfill, by decision).
- `request_check` takes `kind: "save"` with an ability. The bonus is the ability modifier plus proficiency if the
  class has that save. Poisoned and frightened do not affect saves; exhaustion does from level 3; restrained gives
  disadvantage on Dexterity saves. DM_TURN says when to ask for a save, which ability resists what, and to apply the
  effect with its tools on a failure (a near_miss can be half).
- The card reads "Dexterity saving throw"; the character sheet lists all six saves with the proficient ones marked;
  the class views (campaign detail, character creation) show the class's saves when it has them.

---

## 9a. Chapters & memory (Phase 4, built 2026-12-08)

### How it plays
- The DM calls `end_chapter { nextChapterTitle, reason }` when an arc has truly ended (quest done or failed, threat
  dealt with, new region, rest or time skip after a climax). Its reply closes the chapter and hints at what is next;
  the player keeps playing straight into the next chapter.
- The chat shows a divider after that reply: "End of chapter N · title", the recap, then "Chapter N+1 · new title".
  The header line above the chat moves to the new chapter.
- A **Chapters** button in the play header opens a journal drawer: every chapter, newest first, with its recap and
  "Your choices". The current one is marked "Now playing" and shows the running chapter notes
  (`campaign_game_state.chapter_summary`) until it ends (changed 2026-12-09 at the user's request; these notes are
  written for the DM and may mention things the player has not learned). A closed chapter's DM summary is never sent.

### Decisions (user, 2026-12-08)
| # | Question | Decision |
|---|---|---|
| 1 | Who ends a chapter | The DM, plus a **soft** safety net. Nothing ends a chapter by turn count. From turn 40 of a chapter the context reminds the DM it *may* close it at a natural pause, and never to cut a scene, fight, conversation or danger short. |
| 2 | What the player sees | Divider with recap in the chat + Chapters journal drawer |
| 3 | Vector search | Chapters and lore |

### Rules
- `end_chapter` is refused in the first 5 turns of a chapter (`MIN_CHAPTER_TURNS`), when a roll was requested in the same
  reply, or twice in one reply. `request_check` is refused after `end_chapter` in the same reply.
- Closing runs after the narration and is saved **in the turn's transaction**, so the `chapter_ended` event is stored
  with the turn that ended it:
  1. `CLOSE_CHAPTER.md` (one `chatJSON` call) reads the running notes and every message of the chapter (newest 60k
     characters) and returns `summary` (DM memory, secrets marked), `recap` (player-facing), `playerDecisions[]`
     and `carryOver` (the next chapter's starting notes).
  2. The summary is embedded (`narrative_summary_embedding`).
  3. Related ids are collected **by code** from the turns' events: `moved` → POIs, `npc_met` → NPCs, quest offer/update
     → quests, item grant/received → items (those events now carry `itemId`). Monsters and factions are not collected.
  4. The chapter gets `end_turn_number`, `closed_at`, `recap`…; chapter N+1 opens with `start_turn_number = turn + 1`,
     `prev/next_chapter_id` linked; `game_state.current_chapter_id` moves; `chapter_summary` is reset to `carryOver`.
  - That turn skips the usual `UPDATE_CHAPTER_SUMMARY` call.
- Failures never lose the turn: if the closing call fails, the chapter closes with the running notes as its summary and
  no recap; if embedding fails, the chapter is found by text search only.

### DM context and tools
- Context: **"Story so far (earlier chapters)"**: the last 2 closed chapters' summaries in full (up to 3000
  characters each), older ones as title and recap line. **"Current chapter"**: number, title, turn in the chapter,
  the long-chapter reminder from turn 40, and the running notes.
- `recall_past_events { query }`: closed chapters by embedding distance (pgvector `<=>`), top 3; falls back to word search.
- `get_related_lore { query }`: lore by meaning, top 5. Lore without an embedding (all lore made before Phase 4, and new
  lore from `create_lore`) is embedded the first time a campaign's lore is searched, so no backfill script is needed.
  Falls back to word matching if embeddings fail.
- DM_TURN.md has a "Chapters and memory" section.

### Server pieces
- Migration **055** `add-chapter-memory`: `chapters.recap`, `start_turn_number` (default 0, right for every existing chapter 1),
  `end_turn_number`, `closed_at`, unique `(campaign_id, chapter_number)`; `lore.embedding vector(1536)`.
- `aiProvider.embed(texts)`: `text-embedding-3-small` at 1536 dimensions, or `OPENAI_EMBEDDING_MODEL`.
- `chapter.service` (closing, embed, related ids, close + open next, search), `lore.service` (search by meaning),
  vector SQL in `chapter.repository` / `lore.repository` (the vector columns are not on the Sequelize models).
- Tools in `orchestration/agent/tools/chapterTools.ts`; closing in `TurnOrchestration.prepareChapterClose`.
- `GET /play/campaign/:campaignId/chapters` → `[{ number, title, recap, playerDecisions, startTurnNumber, endTurnNumber, isCurrent }]`.

### Client pieces
`PlayChapterDivider` (in `PlayMessage`), `chapter/ChapterJournalDrawer` + `hooks/play/chapter/useChapterJournal`,
header button, `campaignPlay.chapters.*` strings.

### Verified
- Migration 055 up, down and up again on a copy of the database.
- Scripted model on that copy (campaign 25):
  - chapter close with summary, recap, embedding, links, carry-over and event
  - `end_chapter` refused one turn in, and blocks a check in the same reply
  - recall finds the closed chapter through pgvector; lore embedded on first search
  - "Story so far" and the reminder appear only from turn 40
  - fallback when the closing call fails
- Headless Chrome: divider and journal render, no console errors.
- **Not yet tried with a real model** (does it end chapters at good moments? are the summaries good?).

---

## 9b. Quest log and new places (Phase 5 extras, built 2026-12-09)

### Decisions (user, 2026-12-09)
| # | Question | Decision |
|---|---|---|
| 1 | What the quest log shows | **Basic log**, no migration: quests grouped by status with description, difficulty, who gave it and where it leads. No progress entries over time |
| 2 | How a new place's map is drawn | **Inside the turn**: the reply waits for the map, so the player can walk straight in. At most 1 new area and 1 new POI per turn |

### Quest log
- **Quests** button in the play header → drawer "Quest log", fetched fresh every time it opens.
- Groups in order: Active (`in_progress`, bronze border), Waiting for your answer (`offered`, with **Review offer**,
  which closes the log and opens the offer window), Completed, Failed, Declined. `open` quests (the DM's plans) are never sent.
- `GET /quest/campaign/:campaignId` now returns, per quest, `giverName`, `locationName`, `locationAreaName` (resolved
  server side), sorted by that group order, newest first inside a group. Still no `gmInstruction`.
- Files: `components/play/quest/QuestLogDrawer.tsx`, `hooks/play/quest/useQuestLog.ts`, `campaignPlay.quests.*` strings.

### New places in play: `create_area` / `create_poi` (turn only)
- `create_area { parentAreaId?, levelType, name, description, location, overview?, lore? }`: no model call. Depth and
  path come from the parent; refused if an area of the same name exists (case-insensitive) or the parent is unknown.
- `create_poi { areaId, name, type, description, location, overview?, lore? }`: the DM writes the details; the server
  draws the map with the generation prompts (`GENERATE_POI_ASCII.md` then `GENERATE_POI_TILE_DISPLAY.md`, via the new
  `worldService.drawPOIMap`, which reuses the generation code). A failed tile display falls back to defaults; a failed
  map call fails the tool and the DM carries on without the place. Refused for a duplicate POI name anywhere in the campaign.
- Both save their optional lore (`source_type` area / poi), emit `place_added` (chips "New area: …" / "New place: …")
  and mark the scene changed, so "Where you are" updates. The DM then uses `move_player` as usual.
- Creation limits: `area: 1`, `poi: 1` per turn, `0` in the opening.
- DM_TURN.md: create a place only when the player heads somewhere that truly does not exist; check `get_poi_list`
  first; `create_area` first when no area fits.
- **Waiting line**: while `create_poi` draws, an in-memory `turnActivity` (`utils/turnActivity.ts`) holds
  `{ kind: 'drawing_place', name }`; `GET /state` returns it as `turnActivity`. The client polls `/state` every 3 s while
  its own turn runs (and already polls when waiting on another tab's turn) and shows
  "The Dungeon Master is drawing a new place: …" instead of "thinking". Cleared when the tool or the turn ends.

### Verified
- Scripted model on a copy of the database (campaign 25):
  - area under a parent (depth, path, lore) and a POI with a drawn map, its lore and the player moved in
  - refusals: second area or POI in one turn, unknown area, duplicate name
  - the activity is set during drawing and cleared after
  - quest log order and names; `open` quests hidden
- Headless Chrome: the new place's map and chips, the quest log, Review offer → offer window, the drawing line
  (turn request held open in the browser). No console errors.
- **Not yet tried with a real model**: whether it creates places at sensible moments, and how long drawing takes.

---

## 9c. Tool search (built 2026-12-09)

Why: a turn offered ~56 tools in full. In a real turn log (`campaign-24-turn-4`) the tool definitions were 34k of the
prompt's 58k characters, while 3 real turns used only 8 different tools. Many tools hurt the model's accuracy.

How it works (after Claude Code's ToolSearchTool):
- Turns start with **12 always-loaded tools** (`ALWAYS_LOADED` in `orchestration/agent/tools/index.ts`): `request_check`,
  `move_player`, `set_player_position`, `place_npc`, `get_npc_detail`, `update_npc_relationship`, `update_npc_memory`,
  `set_time_and_weather`, `offer_items`, `change_hp`, `add_condition`, `use_spell_slot`, plus `tool_search`.
- A "## Your tools" system message the engine inserts after the instructions lists the loaded tools ("call them directly")
  and **names** the others ("not loaded yet"). Added 2026-12-09: both searches in the first real logs asked for tools
  that were already loaded. A search that finds a loaded tool now answers `alreadyLoaded` and says not to search for it.
- `tool_search { query, max_results? }` (default 5, max 10) loads tools; they are offered in full from the next round on
  (the offered list is rebuilt every round). Queries: words ("heal damage"), `select:a,b` for exact names, `+word`
  for a required word. Scoring: name part 10, name part prefix 6, search hint 4, description word 2
  (`orchestration/agent/toolSearch.ts`, pure functions). `SEARCH_HINTS` in the tools index add words a name lacks
  (`change_hp`: "damage heal…").
- A deferred tool called **by name without searching** still runs (arguments are validated as usual) and is loaded from then on,
  so a retry has its schema. DM_TURN.md tells the DM to load tools with `tool_search`.
- The loaded set lives on `AgentToolContext.loadedToolNames` for one run; the next turn starts again from the 12.
- The **opening is unchanged**: it gets every opening tool (`deferTools` off), since it is a one-off setup run.
- Agent logs list only the tools offered at the end of the run.

Verified (no database needed): all 12 names exist; 14 realistic DM queries each find the right tool in the top 3;
the engine offers 13 tools in round 1, loads searched and directly called tools for later rounds, places the name list
before the conversation, and leaves the opening untouched. Tool definitions per request: **27.7k → 8.4k characters (−70%)**.
**Not yet tried with a real model**: does it search when it should, or call deferred tools blindly?

---

## 9d. World positions and smaller gaps (built 2026-12-11)

### Smaller gaps closed
- `create_npc`, `set_player_position`, `get_lore_list` are available to the opening too (progress steps: populating / placing).
- `update_npc_status { npcId, status?, hpChange?, hp? }`: combat-profile HP, kept within 0..max; refused for an NPC
  without a combat profile; at 0 HP without a status it tells the DM to set unconscious or dead. The scene context shows
  `HP x/y, AC z` for NPCs that have a profile.
- `get_character_sheet` returns `recentPlayerActions` (latest 10: text + turn, `null` = not yet seen by the DM).
  The action text comes from `describePlayerAction` in `contextBuilder.ts`, shared with the turn context.

### World positions (decisions, user, 2026-12-11)
| # | Question | Decision |
|---|---|---|
| 1 | How places get positions | **One cartographer call** after areas and POIs are generated. `descriptive_location` stays the written location; positions are new columns |
| 2 | Existing campaigns | **New campaigns only**, no backfill code |
| 3 | Where the player sees it | The play page's "Where you are" card |

- Migration **056** `add-world-positions`: `maps.width_km`, `areas.world_x/world_y/world_radius`, `pois.world_x/world_y`.
  One plane for the world: x east, y south (north up), 0–1000; `width_km` is its real width. Null = never charted.
- `CHART_WORLD_MAP.md` (one `chatJSON` call, `worldService.chartWorldMap`): every area as a circle, every POI as a point,
  plus `widthKm`. `utils/worldChart.ts` (pure) settles the proposal: children inside their parent (radius ≤ 0.7 of it),
  POIs inside their area, anything left out gets a spot by its parent, `widthKm` clamped 5–20000.
- Campaign generation runs it in its own branch once the POIs exist, **only when that run generated the POIs**
  (continuing an older campaign does not chart it). A failure only means no drawn map.
- `create_area` / `create_poi` place the new place with `PLACE_ON_WORLD_MAP.md` (`worldService.placeOnWorldMap`) inside
  its parent; nothing happens on an uncharted map; a failed call falls back to a spot by the parent.
- Bearings (`describeBearing`): "north-east, about 3 km", as the crow flies. The DM context gives them for nearby places
  (sorted nearest first) and for neighbouring areas (to their middle); DM_TURN.md tells the DM to use them for directions
  and travel time.
- Scene `surroundings` adds `direction` per area/POI and `chart` (null when uncharted). The "Where you are" card shows a
  schematic SVG map (`PlayWorldMap` + `usePlayWorldMap`): areas as circles, places as dots, the player's place ringed,
  scale bar; click to enlarge with Nearby / Region / Whole world views. Directions are listed under each place.

- **Campaign page** (2026-12-12): the World Map tab shows the same map below the area/POI details
  (`GET /world/chart/:campaignId` → `{ widthKm, areas, pois }` or null when never charted). It centres on the tree
  selection (Nearby on a new selection, Whole world with nothing selected; a picked view lasts until the selection
  changes), and clicking an area or a place selects it in the tree. Shared client pieces: `hooks/world/useWorldMapFrames.ts`
  (the three views) and `components/world/WorldMapSvg.tsx` (drawing); the play page uses them too.
- Known: place names can overlap where places sit close together (no label collision handling).

### Verified
- Migration 056 up, down and up again on a copy. Scripted cartographer on a copy:
  - every area and POI placed, child areas inside parents (one proposal deliberately outside was pulled in)
  - bearings, nearby places sorted, a new POI placed inside its area, uncharted maps left alone
- NPC HP (damage, clamp at 0 and max, set + status, refusals), recent actions, and opening tool lists were tested.
- Headless Chrome: map card and enlarged world view render, no console errors.
- **Not yet tried with a real model** for a newly generated campaign. Campaign 24 in the user's database was charted by
  a "continue generation" run before that path was excluded; its positions were left as they are.

---

## 9e. Resources tab and rests (built 2026-12-23)

### Decisions (self, from the request)
- The player rests with a **Short rest / Long rest** button in the **Sheet** tab, under the vitals (a rest gives back HP, hit
  dice, spell slots and resources, so it is not a resources thing). The **Resources** tab only shows the class resources the
  character has now with their recovery rules; no locked resources, no per-level table; the tab is hidden for classes without any. It is not a
  DM tool: the rules apply at once, like equipping, and a player action ("took a long rest ... recovered: ...") tells
  the DM next turn. `DM_TURN.md` says: never restore anything for a rest, move the clock about 1 h / 8 h, narrate briefly.
- Refused while a roll is pending or a turn is running (same lock as equipping).
- **Short rest:** resources by their `short` recovery, pact magic slots, and any number of hit dice the player chooses to
  spend (server rolls the die + Constitution modifier per die, minimum 0 each).
- **Long rest:** full HP, half the hit dice back (at least 1), every spell slot, resources by their `long` recovery,
  one level of exhaustion off. Hit dice cannot be spent on a long rest.
- Recovery: `percentage` rounds up (so any recovery above 0 gives at least 1), `flat` is a count, both capped at max.
  A resource whose class has no recovery rule returns fully on a long rest only.
- Hit dice: one per level; only `characters.hit_dice_used` is stored (**migration 057**, default 0, so existing
  characters start with all of them).
- `restore_resource` / `restore_spell_slots` stay for story events (a potion, an artifact); their descriptions say never to use them for resting.

### Built
- Server: `POST /play/campaign/:id/rest { type, hitDice }` -> `CharacterPanelOrchestration.rest`; rules in `utils/restRules.ts`;
  `CharacterStateService.recoverResources / spendHitDice / recoverHitDice / reduceExhaustion`; the panel now returns
  `resources` (hit dice, slot behaviour, class resources with recovery) instead of `progression.resources`; owned resources listed first.
- Client: `CharacterRestSection` + `useCharacterRestSection` (hit dice, Rest buttons, confirm modal that previews what comes back,
  last-rest result), shown in `CharacterSheetTab`; `CharacterResourcesTab` (pool bar, description, recovery tags); the Progression tab no longer lists resources.

### Verified
- Migration 057 on a copy. Scripted on a copy (level 4, pact caster): short rest with a hit die (roll + CON, slot back),
  long rest (HP, 2 hit dice, resource, exhaustion 2 -> 1 -> 0 -> nothing), refusals (hit dice on a long rest, more dice than left).
- Headless Chrome: new tab, short rest modal, result alert and the chat line render; no console errors.

---

## 11. Combat mode (first pass, designed 2026-12-23)

### Decisions (user, 2026-12-23)
1. Enemies are played by a **small AI call per enemy turn** that picks from that creature's action list; the engine
   rolls everything. Rule-based fallback (move to the nearest foe, best attack) if the call fails.
2. **No narrative during combat**: one short line per action in a combat log. The DM narrates once, when combat is over.
3. Combat starts from the **player** (Attack on a token's hover card) or from the **DM** (`start_combat` tool). It ends
   when one side is down or flees.
4. **First pass only**: single-target attacks, saves, healing, movement, Dash/Dodge/Disengage, flee. Later: opportunity
   attacks, reactions in play, concentration, area spells, death saves, conditions in combat.
5. **New campaigns only**: no defaults or fallbacks for content generated before the new fields.

### Data (migration 058)
- `spells`: `casting_time` (action | bonus_action | reaction | longer), `target` (self | creature | area), `healing`
  (dice, e.g. "1d8"; the spellcasting modifier is added), `reaction_trigger`; `spell_save_properties.damages` (JSONB).
- Class features (JSONB): `activation` (passive | action | bonus_action | reaction | free), `resourceName`,
  `resourceCost`, `trigger`.
- Creature actions (monsters, NPC combat profiles; JSONB): `cost`, `kind` (attack | save | heal | multiattack | effect),
  `attackBonus`, `damage` ("1d6+2 piercing"), `reachFeet`, `rangeFeet`, `saveAbility`, `saveDc`, `healing`, `attacks`
  (multiattack: names of the attacks it makes).
- `combats`: campaign, POI, status (active | ended), outcome, round, turn index, combatants (JSONB: key, kind, ref id,
  name, initiative, side, status), the current turn's economy (JSONB), log (JSONB), who started it, resolved turn number.
  HP stays where it lives (character, NPC combat profile, monster instance); positions stay on the POI.

### Rules
- Grid: 1 tile = 5 ft, 8 directions, a diagonal costs 5 ft. Movement is a shortest path over walkable, free tiles.
- Initiative: d20 + DEX modifier; ties by DEX score, then random. Surprised side skips round 1.
- Player actions are built every turn from equipped weapons (finesse = best of STR/DEX, ranged = DEX, light weapon in the
  off hand = bonus-action attack), prepared spells (casting time, slot), active class features (activation, resource),
  and standard actions (Dash, Dodge, Disengage). Each entry: cost, resolution, what it consumes, range, availability.
- Attack: d20 + bonus vs AC; a natural 20 doubles the dice. Save: d20 + save modifier vs DC; damage by the spell's
  fail/success percentages. Healing: dice + modifier. Effect: spends the cost and is logged; nothing is computed.
- An NPC without a combat profile gets one at combat start from its lore, with a challenge-rating ceiling worked out in
  code (party level); HP, AC, attack bonus and save DC are clamped to that ceiling.
- Ends: all enemies down or fled (victory), the player at 0 HP (defeat), the player flees (only with no enemy next to
  them). Then the DM gets a turn with the combat summary, like a rolled check.

### Phases
- [x] C1 Data + generation (migration 058, prompts, schemas, `create_monster` / `create_spell` tools). Class resources
      carry `usage.usedBy` (feature names), because features are generated before resources.
- [x] C2 Engine: `utils/dice.ts`, `utils/combatRules.ts`, `utils/combatActions.ts` (one action list),
      `services/combat.service.ts`, `orchestration/combat/combatOrchestration.ts` + `enemyBrain.ts`,
      `POST/GET /play/campaign/:id/combat[/start|act|move|end-turn|advance|flee|resolve]`, `start_combat` DM tool
      (checks the enemies stand in the place), `TurnOrchestration.resolveCombat` (aftermath turn with a battle report),
      chat and rests refused during a fight.
- [x] C3 Battle UI: `CombatScreen` + `useCombatScreen` (full screen, turn order with HP, map with move tiles and
      target rings, Action / Bonus action / Reaction tabs, aiming, End turn, Flee, log, result card), `PlayCombatReport`
      in the chat, **Attack** in the token panel (the hover tooltip cannot hold a button; it says "click to attack").

### Verified (2026-12-23)
- Scripted on a copy with a fake model: initiative, enemy turns (AI and fallback), weapon / spell attack, healing
  spell with a slot, feature with a resource, movement, crits, the player going down (defeat), mode back to narrative,
  chat refused during the fight, an NPC profile generated at start and clamped (asked CR 9 / 300 HP, got CR 1 / 45 HP).
- Headless Chrome: battle screen, aiming, enemy turn on its own, move tiles, result card, battle report in the chat.
- **Not tried with a real model**: enemy decisions, `start_combat` timing, the aftermath narration. Older content has
  none of the new fields (by decision), so a real test needs a newly generated campaign.

- Floating text (2026-12-24): each log entry carries `effects` (target, kind, amount); the battle map draws them
  rising over the token ("-3", "-9!" for a crit, "+4", "Miss", "Saved", "Down!", "Dodge", "Dash", "Fled", or the
  action's name), in order, 0.7 s apart when several arrive together (the enemies' turns). History is not replayed on load.

### Later passes
- [ ] Reactions in play (opportunity attacks, Shield-like spells): listed today, not usable
- [ ] Concentration, area spells on the grid, conditions in combat, death saves, upcasting
- [ ] Thrown weapons at range (thrown is melee today), two-weapon fighting rules beyond the light off-hand attack
- [ ] Feature actions only spend their cost and resource; their effects are not computed
- [ ] Allies / companions on the player's side

---

## 10. Pending tasks

Tick them off here as they are built.

### Ability checks (§9)
- [x] **Phase B — saving throws:** `saving_throws` on classes (migration 054, class generation prompt), `save` check kind (§9.7)
- [ ] Backfill `saving_throws` for classes made before migration 054 (they have none, so no save proficiency)
- [ ] Saves that fail without rolling (paralyzed, stunned, petrified, unconscious on Str/Dex) are only a DM instruction, not enforced
- [ ] Contested checks (player vs NPC), group checks
- [ ] Expertise, Inspiration, Bardic Inspiration dice
- [ ] A way to give up on a requested check instead of rolling
- [ ] Try with a real model and tune when the DM asks for a roll

### Phase 4 — chapters & memory (§9a)
- [x] `end_chapter` (title, summary, decisions, related ids; open the next chapter)
- [x] Embeddings (`embed()` on the provider)
- [x] `recall_past_events`
- [x] `get_related_lore`
- [ ] Try with a real model: when it ends chapters, quality of summary / recap / carry-over, use of recall and lore
- [ ] Related monsters and factions are not collected (no events carry their ids)
- [ ] The player cannot ask to end a chapter (DM only, by decision); revisit if wanted

### Phase 5 — extras
- [x] Sheet / inventory / equipment / spells / features / resources panels, equip → modifiers (§7a)
- [x] Quest log panel (basic, §9b)
- [ ] Quest progress entries written by the DM (deferred by decision; needs a migration)
- [ ] Companions (`recruit_companion` / `dismiss_companion`, max 3, needs a combat profile)
- [x] `create_area` / `create_poi` (§9b)
- [ ] Try `create_poi` with a real model: when it is used, and how long the map takes (the turn waits; the 5-minute turn lock must not run out)
- [ ] New areas have no factions; `create_area` could take faction ids
- [ ] Turn streaming over SSE

### Gaps in what is built (§7.2)
- [x] `create_npc`, `set_player_position`, `get_lore_list` for the opening too (§9d)
- [x] `update_npc_status`: combat-profile HP (§9d)
- [ ] List tools: the missing filters
- [x] `get_character_sheet`: recent player actions (§9d)
- [ ] Items without an `equip_slot` cannot be equipped (decide: default weapons to `hand`, armor to `armor`?)
- [ ] Choosing which hand a one-handed item goes into
- [ ] Armor strength requirement is not enforced
- [ ] DM movement is not path-checked (a creature can be moved through walls)
- [ ] Map: selected state on a token; the zoomed view does not follow the player
- [ ] Play page has no theme toggle (it lived in the sidebar)
- [x] Places have coordinates for new campaigns: cartographer call, bearings for the DM, drawn map (§9d)
- [ ] Try the cartographer with a real model on a new campaign; check the map matches the written locations
- [ ] Campaigns made before migration 056 have no positions (no backfill, by decision)

- [ ] Backfill starting slots for half/third casters made before 2026-12-07 (they still have 0 slots and 0 spells)
- [ ] Levelling up: nothing raises a character's level yet, so slots, spell limits, proficiency and features stay at
      their level 1 values (needs XP or milestones, HP gain, new slots/spells, feature unlocks)

### Rests (§9e)
- [x] Resources tab, short and long rest, hit dice (migration 057)
- [ ] Run `npm run db:migrate` on the real database (057)
- [ ] Try with a real model: that it moves the clock after a rest and does not call the restore tools
- [ ] Hit dice have no way to be gained at level up (levelling is not built); race resources are never created
- [ ] A rest cannot be interrupted (ambush, watch); the DM can only narrate it
- [ ] Temporary effects with a turn duration are not ended by a rest

### Workshop (`WORKSHOP_BE.md`, `WORKSHOP_FE.md`)
- [x] Backend: blueprints in their own tables, modules, maps, copy to a campaign, monsters (migration 059)
- [ ] Run `npm run db:migrate` on the real database (059); the new server code needs it for every campaign query
- [ ] Campaign, faction and similar responses have no `createdAt` (services read `created_at`), so cards show no date
- [x] Frontend: `/workshop` list and editor, class page, "Use a blueprint" on Create Campaign; checked in a browser 2026-12-25 on a scratch database with the AI stubbed
- [x] Campaign content can be edited until the adventure starts (2026-12-27): `/campaign/:id/content/...` runs the Workshop's rules on the campaign tables (`orchestration/content/`), `CampaignEditGuard` refuses started or still generating campaigns, "Edit campaign" on the campaign page opens the Workshop forms
- [ ] Workshop FE: coming back to the World & Map tab while a map is still drawing shows no progress bar (the map is saved; reopen the tab after it finishes)
- [ ] Try with a real model: tilemap with layout instructions, world map, opening and a fight on a copied campaign

### Tool search (§9c)
- [ ] Try with a real model; tune `ALWAYS_LOADED` and `SEARCH_HINTS` from the agent logs (which tools get searched every turn → load them always)

### Not planned yet
- [x] Combat mode, first pass (§11)

