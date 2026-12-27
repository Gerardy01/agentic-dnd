// hooks
import usePlaySceneMap from '@/hooks/play/usePlaySceneMap';

// components
import POIMapCanvas from '@/components/campaign/detail/POIMapCanvas';
import PlaySceneOccupants from '@/components/play/PlaySceneOccupants';
import PlaySurroundings from '@/components/play/PlaySurroundings';
import PlayTokenDetails from '@/components/play/PlayTokenDetails';

// interfaces
import type { PlayCharacter, PlayScene, SceneToken } from '@/models/playInterfaces';

interface Props {
  scene: PlayScene;
  character: PlayCharacter;
  onSelectTokens: (tokens: SceneToken[]) => void;
}

export default function PlaySceneMap({ scene, character, onSelectTokens }: Props): React.JSX.Element {
  const { tokens, getTokensAt, isTileClickable, handleClickTile, handleHoverSymbol, handlePreviewsReady } =
    usePlaySceneMap(scene, onSelectTokens);

  return (
    <POIMapCanvas
      key={scene.poiId}
      grid={scene.grid}
      tileDisplay={scene.tileDisplay}
      legend={scene.legend}
      highlightSymbol={null}
      showGrid
      title={scene.poiName}
      subtitle={scene.areaPath.join(' › ')}
      fullscreenAside={
        <>
          <PlaySceneOccupants scene={scene} onSelectTokens={onSelectTokens} />
          <PlaySurroundings surroundings={scene.surroundings} />
        </>
      }
      onHoverSymbol={handleHoverSymbol}
      onPreviewsReady={handlePreviewsReady}
      tokens={tokens}
      isTileClickable={isTileClickable}
      onClickTile={handleClickTile}
      renderHoverDetail={(x, y) => <PlayTokenDetails tokens={getTokensAt(x, y)} character={character} />}
    />
  );
}
