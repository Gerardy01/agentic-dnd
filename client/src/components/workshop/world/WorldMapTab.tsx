import { Button, Empty, Tree } from 'antd';
import { GlobalOutlined, PlusOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import useWorldMapTab from '@/hooks/workshop/world/useWorldMapTab';
import type { UnsavedGuard } from '@/hooks/global/useUnsavedGuard';

// components
import CampaignTabSkeleton from '@/components/campaign/detail/CampaignTabSkeleton';
import CampaignWorldMap from '@/components/campaign/detail/CampaignWorldMap';
import DetailHeader from '@/components/workshop/shared/DetailHeader';
import ModuleDrawer from '@/components/workshop/shared/ModuleDrawer';
import WorldDetails from '@/components/workshop/world/WorldDetails';
import AreaDetails from '@/components/workshop/world/AreaDetails';
import PoiDetails from '@/components/workshop/world/PoiDetails';
import WorldForm from '@/components/workshop/world/WorldForm';
import AreaForm from '@/components/workshop/world/AreaForm';
import PoiForm from '@/components/workshop/world/PoiForm';
import TilemapSection from '@/components/workshop/world/TilemapSection';
import { formStyles } from '@/components/workshop/shared/formStyles';

// constants
import { palette } from '@/constants/theme';

// interfaces
import type { World } from '@/models/workshopInterfaces';

interface Props {
  contentPath: string;
  world: World | null;
  /** False for a campaign, which does not record what kind of place it is */
  hasPlaceTypes?: boolean;
  guard: UnsavedGuard;
  onChanged: () => void;
}

export default function WorldMapTab({
  contentPath,
  world,
  hasPlaceTypes = true,
  guard,
  onChanged,
}: Props): React.JSX.Element {
  const {
    loading,
    areas,
    factions,
    selection,
    selectionKey,
    selectedArea,
    selectedPoi,
    parentName,
    editing,
    treeData,
    expandedKeys,
    parentChoices,
    chart,
    chartSelection,
    unchartedCount,
    drawingChart,
    draws,
    startDraw,
    handleSelectKey,
    handleExpand,
    handleAddArea,
    handleAddSubArea,
    handleAddPlace,
    handleEditWorld,
    handleEditArea,
    handleEditPoi,
    handleCloseDrawer,
    handleSaveWorld,
    handleSaveArea,
    handleSavePoi,
    handleDeleteArea,
    handleDeletePoi,
    handleDrawChart,
  } = useWorldMapTab(contentPath, world, guard, onChanged);
  const { t } = useTranslation();

  if (loading) {
    return (
      <div style={styles.skeleton}>
        <CampaignTabSkeleton variant="map" />
      </div>
    );
  }

  return (
    <div style={styles.layout}>
      <div style={styles.side}>
        <div style={formStyles.line}>
          <Button size="small" icon={<PlusOutlined />} disabled={!world} onClick={handleAddArea}>
            {t('workshop.map.addArea')}
          </Button>
          <Button size="small" icon={<PlusOutlined />} disabled={!selectedArea} onClick={handleAddSubArea}>
            {t('workshop.map.addSubArea')}
          </Button>
          <Button size="small" icon={<PlusOutlined />} disabled={!selectedArea} onClick={handleAddPlace}>
            {t('workshop.map.addPlace')}
          </Button>
        </div>
        <Tree
          blockNode
          treeData={treeData}
          selectedKeys={[selectionKey]}
          expandedKeys={expandedKeys}
          onExpand={handleExpand}
          onSelect={(_, info) => handleSelectKey(String(info.node.key))}
          style={styles.tree}
        />

        <Button block icon={<GlobalOutlined />} loading={drawingChart} disabled={!areas.length} onClick={handleDrawChart}>
          {t('workshop.map.drawWorld')}
        </Button>
        {unchartedCount > 0 && (
          <p style={formStyles.hint}>{t('workshop.map.uncharted', { count: unchartedCount })}</p>
        )}
        {chart && chart.areas.length > 0 && (
          <CampaignWorldMap
            chart={chart}
            areas={areas}
            selectedNode={chartSelection}
            onSelectArea={(area) => handleSelectKey(`area-${area.id}`)}
            onSelectPOI={(poi) => handleSelectKey(`poi-${poi.id}`)}
          />
        )}
      </div>

      <div style={styles.main}>
        {selection.kind === 'world' &&
          (world ? (
            <>
              <DetailHeader title={t('workshop.map.world')} onEdit={handleEditWorld} />
              <WorldDetails world={world} />
            </>
          ) : (
            <Empty description={t('workshop.map.noWorld')}>
              <Button type="primary" icon={<PlusOutlined />} onClick={handleEditWorld}>
                {t('workshop.map.describeWorld')}
              </Button>
            </Empty>
          ))}

        {selectedArea && (
          <>
            <DetailHeader title={selectedArea.name} onEdit={handleEditArea} onDelete={handleDeleteArea} />
            <AreaDetails area={selectedArea} parentName={parentName} />
          </>
        )}

        {selectedPoi && (
          <>
            <DetailHeader title={selectedPoi.name} onEdit={handleEditPoi} onDelete={handleDeletePoi} />
            <PoiDetails poi={selectedPoi} areaName={parentName} hasType={hasPlaceTypes} />
            <TilemapSection
              key={selectedPoi.id}
              poi={selectedPoi}
              progress={draws[selectedPoi.id]}
              onDraw={startDraw}
            />
          </>
        )}
      </div>

      {editing?.kind === 'world' && (
        <ModuleDrawer
          key={editing.key}
          title={t('workshop.map.editWorld')}
          initialValues={editing.initialValues}
          guard={guard}
          onSave={handleSaveWorld}
          onClose={handleCloseDrawer}
        >
          <WorldForm />
        </ModuleDrawer>
      )}
      {editing?.kind === 'area' && (
        <ModuleDrawer
          key={editing.key}
          title={t(editing.id === null ? 'workshop.map.newArea' : 'workshop.map.editArea')}
          initialValues={editing.initialValues}
          guard={guard}
          onSave={handleSaveArea}
          onClose={handleCloseDrawer}
        >
          <AreaForm parentChoices={parentChoices} factions={factions} />
        </ModuleDrawer>
      )}
      {editing?.kind === 'poi' && (
        <ModuleDrawer
          key={editing.key}
          title={t(editing.id === null ? 'workshop.map.newPlace' : 'workshop.map.editPlace')}
          initialValues={editing.initialValues}
          guard={guard}
          onSave={handleSavePoi}
          onClose={handleCloseDrawer}
        >
          <PoiForm areas={areas} hasType={hasPlaceTypes} />
        </ModuleDrawer>
      )}
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  skeleton: { padding: '8px 16px 16px' },
  layout: { display: 'flex', flexWrap: 'wrap', gap: '24px', padding: '8px 16px 16px', alignItems: 'flex-start' },
  side: { flex: '1 1 260px', maxWidth: '100%', display: 'flex', flexDirection: 'column', gap: '12px' },
  main: { flex: '3 1 420px', minWidth: 0, borderLeft: `1px solid ${palette.border}`, paddingLeft: '24px' },
  tree: { background: 'transparent' },
};
