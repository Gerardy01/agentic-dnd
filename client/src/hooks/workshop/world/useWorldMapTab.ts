import { useCallback, useEffect, useState } from 'react';
import type { TreeDataNode } from 'antd';
import { useTranslation } from 'react-i18next';

// hooks
import useNotification from '@/hooks/global/useNotification';
import useStaticModal from '@/hooks/global/useStaticModal';
import useTilemapDraw, { type TilemapProgress } from '@/hooks/workshop/world/useTilemapDraw';
import type { UnsavedGuard } from '@/hooks/global/useUnsavedGuard';

// api
import { workshopApi } from '@/api';

// utils
import { errorMessageOf } from '@/utils/formErrors';
import { loreBody, text } from '@/utils/workshopMappers';

// interfaces
import type { SelectedMapNode } from '@/hooks/campaign/useCampaignDetail';
import type { ErrorResponse } from '@/models/globalInterfaces';
import type { FactionDataReturn } from '@/models/factionInterfaces';
import type { WorldChart } from '@/models/worldInterfaces';
import type { AreaBody, PoiBody, WorkshopArea, WorkshopPoi, World } from '@/models/workshopInterfaces';

export type NodeSelection = { kind: 'world' } | { kind: 'area'; id: number } | { kind: 'poi'; id: number };

/** What the drawer is open on. A null id is a new area or place. */
export type NodeEditing =
  | { kind: 'world'; key: number; initialValues: World }
  | { kind: 'area'; key: number; id: number | null; initialValues: AreaBody }
  | { kind: 'poi'; key: number; id: number | null; initialValues: PoiBody };

const WORLD_KEY = 'world';

interface UseWorldMapTabReturn {
  loading: boolean;
  areas: WorkshopArea[];
  factions: FactionDataReturn[];
  selection: NodeSelection;
  selectionKey: string;
  selectedArea: WorkshopArea | null;
  selectedPoi: WorkshopPoi | null;
  /** Names the area the selected node is inside */
  parentName: string | undefined;
  editing: NodeEditing | null;
  treeData: TreeDataNode[];
  expandedKeys: string[];
  /** Areas the edited one may move under */
  parentChoices: WorkshopArea[];
  chart: WorldChart | null;
  chartSelection: SelectedMapNode | null;
  unchartedCount: number;
  drawingChart: boolean;
  draws: Record<number, TilemapProgress>;
  startDraw: (poiId: number, layoutPrompt: string) => Promise<void>;
  handleSelectKey: (key: string) => void;
  handleExpand: (keys: React.Key[]) => void;
  handleAddArea: () => void;
  handleAddSubArea: () => void;
  handleAddPlace: () => void;
  handleEditWorld: () => void;
  handleEditArea: () => void;
  handleEditPoi: () => void;
  handleCloseDrawer: () => void;
  handleSaveWorld: (values: World) => Promise<ErrorResponse | null>;
  handleSaveArea: (values: AreaBody) => Promise<ErrorResponse | null>;
  handleSavePoi: (values: PoiBody) => Promise<ErrorResponse | null>;
  handleDeleteArea: () => void;
  handleDeletePoi: () => void;
  handleDrawChart: () => Promise<void>;
}

const keyOf = (selection: NodeSelection): string =>
  selection.kind === 'world' ? WORLD_KEY : `${selection.kind}-${selection.id}`;

/** The area and every area below it */
const subtreeIds = (areas: WorkshopArea[], rootId: number): Set<number> => {
  const ids = new Set([rootId]);
  let size = 0;
  while (size !== ids.size) {
    size = ids.size;
    areas.forEach((area) => {
      if (area.parentAreaId !== null && ids.has(area.parentAreaId)) ids.add(area.id);
    });
  }
  return ids;
};

export default function useWorldMapTab(
  contentPath: string,
  world: World | null,
  guard: UnsavedGuard,
  onChanged: () => void
): UseWorldMapTabReturn {
  const { t } = useTranslation();
  const { errorNotification, successNotification } = useNotification();
  const { confirmationModal } = useStaticModal();

  const [areas, setAreas] = useState<WorkshopArea[]>([]);
  const [factions, setFactions] = useState<FactionDataReturn[]>([]);
  const [chart, setChart] = useState<WorldChart | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [drawingChart, setDrawingChart] = useState<boolean>(false);
  const [selection, setSelection] = useState<NodeSelection>({ kind: 'world' });
  const [editing, setEditing] = useState<NodeEditing | null>(null);
  const [collapsedKeys, setCollapsedKeys] = useState<Set<string>>(new Set());

  const fetchAll = useCallback(async (): Promise<void> => {
    const [[areaError, areaRows], [factionError, factionRows], [chartError, chartData]] = await Promise.all([
      workshopApi.getAreas(contentPath),
      workshopApi.getRows(contentPath, 'faction'),
      workshopApi.getChart(contentPath),
    ]);
    if (areaError) errorNotification(errorMessageOf(areaError, t('global.serverError')));
    else setAreas(areaRows);
    if (!factionError) setFactions(factionRows);
    if (!chartError) setChart(chartData);
    setLoading(false);
    // errorNotification is recreated on every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentPath, t]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const refresh = async (): Promise<void> => {
    await fetchAll();
    onChanged();
  };

  const { draws, startDraw } = useTilemapDraw(contentPath, refresh);

  const pois = areas.flatMap((area) => area.pois);
  const selectedArea =
    selection.kind === 'area' ? (areas.find((area) => area.id === selection.id) ?? null) : null;
  const selectedPoi = selection.kind === 'poi' ? (pois.find((poi) => poi.id === selection.id) ?? null) : null;

  const handleSelectKey = (key: string): void => {
    if (key === WORLD_KEY) {
      setSelection({ kind: 'world' });
      return;
    }
    const [kind, rawId] = key.split('-');
    if (kind === 'area' || kind === 'poi') setSelection({ kind, id: Number(rawId) });
  };

  const toNodes = (parentId: number | null): TreeDataNode[] =>
    areas
      .filter((area) => area.parentAreaId === parentId)
      .map((area) => ({
        key: `area-${area.id}`,
        title: `${area.name} · ${area.levelType}`,
        children: [
          ...toNodes(area.id),
          ...area.pois.map((poi) => ({
            key: `poi-${poi.id}`,
            title: poi.map ? poi.name : `${poi.name} ${t('workshop.map.noMapMark')}`,
            isLeaf: true,
          })),
        ],
      }));

  const treeData: TreeDataNode[] = [
    { key: WORLD_KEY, title: world?.name ?? t('workshop.map.world'), children: toNodes(null) },
  ];
  const allKeys = [WORLD_KEY, ...areas.map((area) => `area-${area.id}`)];

  const editedAreaId = editing?.kind === 'area' ? editing.id : null;
  const excluded = editedAreaId ? subtreeIds(areas, editedAreaId) : new Set<number>();
  const parentAreaId = selectedArea?.parentAreaId ?? selectedPoi?.areaId ?? null;

  const report = (error: ErrorResponse): void => errorNotification(errorMessageOf(error, t('global.serverError')));

  const handleCloseDrawer = (): void => {
    guard.markClean();
    setEditing(null);
  };

  const openWorld = (): void => {
    setEditing({
      kind: 'world',
      key: Date.now(),
      initialValues: world ?? { name: '', description: '', currencyName: '', descriptiveOverview: '' },
    });
  };

  const openArea = (area: WorkshopArea | null, parentId: number | null): void => {
    setEditing({
      kind: 'area',
      key: Date.now(),
      id: area?.id ?? null,
      initialValues: {
        parentAreaId: parentId,
        levelType: area?.levelType ?? '',
        name: area?.name ?? '',
        description: area?.description ?? '',
        descriptiveOverview: area?.descriptiveOverview ?? '',
        descriptiveLocation: area?.descriptiveLocation ?? '',
        factionIds: area?.factions.map((faction) => faction.id) ?? [],
        lore: { title: area?.lore?.title ?? '', content: area?.lore?.content ?? '' },
      },
    });
  };

  const openPoi = (poi: WorkshopPoi | null, areaId: number): void => {
    setEditing({
      kind: 'poi',
      key: Date.now(),
      id: poi?.id ?? null,
      initialValues: {
        areaId,
        name: poi?.name ?? '',
        type: poi?.type ?? '',
        description: poi?.description ?? '',
        descriptiveOverview: poi?.descriptiveOverview ?? '',
        descriptiveLocation: poi?.descriptiveLocation ?? '',
        lore: { title: poi?.lore?.title ?? '', content: poi?.lore?.content ?? '' },
      },
    });
  };

  const handleSaveWorld = async (values: World): Promise<ErrorResponse | null> => {
    const [error] = await workshopApi.saveWorld(contentPath, {
      name: text(values.name),
      description: text(values.description),
      currencyName: text(values.currencyName),
      descriptiveOverview: text(values.descriptiveOverview),
    });
    if (error) return error;

    successNotification(t('workshop.saved'));
    onChanged();
    handleCloseDrawer();
    return null;
  };

  const handleSaveArea = async (values: AreaBody): Promise<ErrorResponse | null> => {
    const [error, saved] = await workshopApi.saveArea(contentPath, editedAreaId, {
      parentAreaId: values.parentAreaId ?? null,
      levelType: text(values.levelType),
      name: text(values.name),
      description: text(values.description),
      descriptiveOverview: text(values.descriptiveOverview),
      descriptiveLocation: text(values.descriptiveLocation),
      factionIds: values.factionIds ?? [],
      lore: loreBody(values.lore),
    });
    if (error) return error;

    successNotification(t('workshop.saved'));
    await refresh();
    setSelection({ kind: 'area', id: saved.id });
    handleCloseDrawer();
    return null;
  };

  const handleSavePoi = async (values: PoiBody): Promise<ErrorResponse | null> => {
    const [error, saved] = await workshopApi.savePoi(contentPath, editing?.kind === 'poi' ? editing.id : null, {
      areaId: values.areaId,
      name: text(values.name),
      type: values.type || undefined,
      description: text(values.description),
      descriptiveOverview: text(values.descriptiveOverview),
      descriptiveLocation: text(values.descriptiveLocation),
      lore: loreBody(values.lore),
    });
    if (error) return error;

    successNotification(t('workshop.saved'));
    await refresh();
    setSelection({ kind: 'poi', id: saved.id });
    handleCloseDrawer();
    return null;
  };

  const handleDeleteArea = (): void => {
    if (!selectedArea) return;
    const ids = subtreeIds(areas, selectedArea.id);
    const content = t('workshop.map.deleteArea', {
      areas: ids.size - 1,
      places: pois.filter((poi) => ids.has(poi.areaId)).length,
    });

    confirmationModal(t('workshop.delete.title', { name: selectedArea.name }), content, async () => {
      const [error] = await workshopApi.deleteArea(contentPath, selectedArea.id);
      if (error) {
        report(error);
        return;
      }
      setSelection({ kind: 'world' });
      await refresh();
    });
  };

  const handleDeletePoi = (): void => {
    if (!selectedPoi) return;

    confirmationModal(
      t('workshop.delete.title', { name: selectedPoi.name }),
      t('workshop.delete.content'),
      async () => {
        const [error] = await workshopApi.deletePoi(contentPath, selectedPoi.id);
        if (error) {
          report(error);
          return;
        }
        setSelection({ kind: 'world' });
        await refresh();
      }
    );
  };

  const handleDrawChart = async (): Promise<void> => {
    setDrawingChart(true);
    try {
      const [error, data] = await workshopApi.drawChart(contentPath);
      if (error) {
        report(error);
        return;
      }
      setChart(data);
      onChanged();
    } finally {
      setDrawingChart(false);
    }
  };

  let chartSelection: SelectedMapNode | null = null;
  if (selectedArea) chartSelection = { type: 'area', data: selectedArea };
  if (selectedPoi) {
    const parent = areas.find((area) => area.id === selectedPoi.areaId);
    chartSelection = { type: 'poi', data: selectedPoi, parentAreaName: parent?.name ?? '' };
  }

  const chartedAreas = new Set(chart?.areas.map((area) => area.id));
  const chartedPois = new Set(chart?.pois.map((poi) => poi.id));
  const uncharted = chart
    ? areas.filter((area) => !chartedAreas.has(area.id)).length + pois.filter((poi) => !chartedPois.has(poi.id)).length
    : 0;

  return {
    loading,
    areas,
    factions,
    selection,
    selectionKey: keyOf(selection),
    selectedArea,
    selectedPoi,
    parentName: areas.find((area) => area.id === parentAreaId)?.name,
    editing,
    treeData,
    expandedKeys: allKeys.filter((key) => !collapsedKeys.has(key)),
    parentChoices: areas.filter((area) => !excluded.has(area.id)),
    chart,
    chartSelection,
    unchartedCount: uncharted,
    drawingChart,
    draws,
    startDraw,
    handleSelectKey,
    handleExpand: (keys) => setCollapsedKeys(new Set(allKeys.filter((key) => !keys.includes(key)))),
    handleAddArea: () => openArea(null, null),
    handleAddSubArea: () => {
      if (selectedArea) openArea(null, selectedArea.id);
    },
    handleAddPlace: () => {
      if (selectedArea) openPoi(null, selectedArea.id);
    },
    handleEditWorld: openWorld,
    handleEditArea: () => {
      if (selectedArea) openArea(selectedArea, selectedArea.parentAreaId);
    },
    handleEditPoi: () => {
      if (selectedPoi) openPoi(selectedPoi, selectedPoi.areaId);
    },
    handleCloseDrawer,
    handleSaveWorld,
    handleSaveArea,
    handleSavePoi,
    handleDeleteArea,
    handleDeletePoi,
    handleDrawChart,
  };
}
