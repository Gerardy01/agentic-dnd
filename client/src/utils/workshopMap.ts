import type { POIAsciiMapData } from '@/models/worldInterfaces';

/** A stored POI map (JSON text); rows may be strings or lists of symbols */
export function parsePoiMapData(rawMap: string | null): POIAsciiMapData | null {
  if (!rawMap) return null;

  try {
    const parsed = JSON.parse(rawMap) as { map?: (string | string[])[]; legend?: POIAsciiMapData['legend'] };
    if (!Array.isArray(parsed.map) || parsed.map.length === 0) return null;

    return {
      map: parsed.map.map((row) => (typeof row === 'string' ? row.split('') : row)),
      legend: Array.isArray(parsed.legend) ? parsed.legend : [],
    };
  } catch {
    return null;
  }
}
