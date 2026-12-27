import { PoiTileKindEnum } from '@/utils/enums';

export const DEFAULT_TILE_COLORS: Record<PoiTileKindEnum, string> = {
  [PoiTileKindEnum.FLOOR]: '#9b9282',
  [PoiTileKindEnum.WALL]: '#6b645a',
  [PoiTileKindEnum.LIQUID]: '#2c6f86',
  [PoiTileKindEnum.VEGETATION]: '#4c7536',
  [PoiTileKindEnum.OBJECT]: '#8a7a62',
  [PoiTileKindEnum.DOOR]: '#6b4524',
};

// Used when the AI leaves out or garbles a tile's kind
export const FALLBACK_TILE_KINDS: Record<string, PoiTileKindEnum> = {
  '#': PoiTileKindEnum.WALL,
  '.': PoiTileKindEnum.FLOOR,
  '~': PoiTileKindEnum.LIQUID,
  ',': PoiTileKindEnum.VEGETATION,
  '"': PoiTileKindEnum.VEGETATION,
  '+': PoiTileKindEnum.DOOR,
};
