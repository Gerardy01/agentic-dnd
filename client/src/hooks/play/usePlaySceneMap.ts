import { useMemo } from 'react';

// utils
import { SceneTokenTypeEnum, type SceneTokenType } from '@/utils/enums';
import type { PoiToken } from '@/utils/poiTileRenderer';

// interfaces
import type { PlayScene, SceneToken } from '@/models/playInterfaces';

interface UsePlaySceneMapReturn {
  tokens: PoiToken[];
  getTokensAt: (x: number, y: number) => SceneToken[];
  isTileClickable: (x: number, y: number) => boolean;
  handleClickTile: (x: number, y: number) => void;
  handleHoverSymbol: () => void;
  handlePreviewsReady: () => void;
}

// Creatures first, then whatever lies on the floor
const TOOLTIP_ORDER: SceneTokenType[] = [
  SceneTokenTypeEnum.PLAYER,
  SceneTokenTypeEnum.NPC,
  SceneTokenTypeEnum.MONSTER,
  SceneTokenTypeEnum.ITEM,
];

// The play map has no legend to update. Must keep its identity: the canvas repaints the terrain when it changes
const ignore = (): void => undefined;

export default function usePlaySceneMap(
  scene: PlayScene,
  onSelectTokens: (tokens: SceneToken[]) => void
): UsePlaySceneMapReturn {
  const tokens = useMemo<PoiToken[]>(
    () =>
      scene.tokens.map((token) => ({
        type: token.type,
        x: token.x,
        y: token.y,
        label: token.type === SceneTokenTypeEnum.PLAYER ? '@' : token.name.charAt(0).toUpperCase(),
      })),
    [scene.tokens]
  );

  const getTokensAt = (x: number, y: number): SceneToken[] =>
    scene.tokens
      .filter((token) => token.x === x && token.y === y)
      .sort((a, b) => TOOLTIP_ORDER.indexOf(a.type) - TOOLTIP_ORDER.indexOf(b.type));

  // The player has the character menu, so only what else is there opens a panel
  const getOthersAt = (x: number, y: number): SceneToken[] =>
    getTokensAt(x, y).filter((token) => token.type !== SceneTokenTypeEnum.PLAYER);

  const isTileClickable = (x: number, y: number): boolean => getOthersAt(x, y).length > 0;
  const handleClickTile = (x: number, y: number): void => onSelectTokens(getOthersAt(x, y));

  return { tokens, getTokensAt, isTileClickable, handleClickTile, handleHoverSymbol: ignore, handlePreviewsReady: ignore };
}
