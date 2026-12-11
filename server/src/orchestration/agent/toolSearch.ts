// ==========================================
// Tool search: the agent starts with a few tools loaded and the others by name only,
// and loads the ones it needs by searching (like Claude Code's ToolSearchTool).
// Pure functions, so the scoring can be tested on its own.
// ==========================================

export type SearchableTool = {
  name: string;
  description: string;
  /** Extra words the tool should be found by ("heal damage wound" for change_hp) */
  searchHint?: string;
};

export const TOOL_SEARCH_NAME = 'tool_search';
export const DEFAULT_SEARCH_RESULTS = 5;
export const MAX_SEARCH_RESULTS = 10;

const SELECT_PREFIX = 'select:';

// Points for one search word, by where it is found
const SCORE_NAME_PART = 10;
const SCORE_NAME_PART_PREFIX = 6;
const SCORE_HINT = 4;
const SCORE_DESCRIPTION = 2;

/** "update_npc_memory" → ["update", "npc", "memory"] */
export const nameParts = (name: string): string[] => name.toLowerCase().split('_').filter(Boolean);

const wordPattern = (term: string): RegExp => new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i');

function scoreTerm(tool: SearchableTool, term: string, pattern: RegExp): number {
  const parts = nameParts(tool.name);
  let score = 0;

  if (parts.includes(term)) score += SCORE_NAME_PART;
  else if (parts.some((part) => part.startsWith(term) || term.startsWith(part))) score += SCORE_NAME_PART_PREFIX;
  if (tool.searchHint && pattern.test(tool.searchHint)) score += SCORE_HINT;
  if (pattern.test(tool.description)) score += SCORE_DESCRIPTION;

  return score;
}

/**
 * Finds tools for a query:
 * - "select:a,b" picks tools by exact name
 * - an exact tool name returns that tool
 * - otherwise words are scored against name parts, search hints and descriptions;
 *   a word starting with "+" must match for a tool to be returned
 */
export function searchTools(tools: SearchableTool[], query: string, maxResults = DEFAULT_SEARCH_RESULTS): string[] {
  const trimmed = query.trim();
  const limit = Math.min(Math.max(1, maxResults), MAX_SEARCH_RESULTS);

  if (trimmed.toLowerCase().startsWith(SELECT_PREFIX)) {
    const wanted = trimmed
      .slice(SELECT_PREFIX.length)
      .split(',')
      .map((name) => name.trim().toLowerCase());
    return tools.filter((tool) => wanted.includes(tool.name.toLowerCase())).map((tool) => tool.name);
  }

  const exact = tools.find((tool) => tool.name.toLowerCase() === trimmed.toLowerCase());
  if (exact) return [exact.name];

  const words = trimmed
    .toLowerCase()
    .split(/[\s,]+/)
    .filter(Boolean);
  const required = words.filter((word) => word.startsWith('+')).map((word) => word.slice(1)).filter(Boolean);
  const terms = [...new Set(words.map((word) => word.replace(/^\+/, '')).filter((word) => word.length >= 2))];
  if (terms.length === 0) return [];

  // One pattern per word for the whole search, not per tool
  const patterns = new Map(terms.map((term) => [term, wordPattern(term)]));

  return tools
    .map((tool) => {
      const scores = new Map(terms.map((term) => [term, scoreTerm(tool, term, patterns.get(term) as RegExp)]));
      const hasRequired = required.every((term) => (scores.get(term) ?? 0) > 0);
      const total = [...scores.values()].reduce((sum, score) => sum + score, 0);
      return { name: tool.name, score: hasRequired ? total : 0 };
    })
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score || left.name.localeCompare(right.name))
    .slice(0, limit)
    .map((entry) => entry.name);
}
