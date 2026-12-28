import { Button, Tabs, Tag, Tooltip } from 'antd';
import { ArrowLeftOutlined, PlayCircleOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import useBlueprintEditor from '@/hooks/workshop/useBlueprintEditor';

// components
import BlueprintPageSkeleton from '@/components/workshop/shared/BlueprintPageSkeleton';
import ReadinessPanel from '@/components/workshop/blueprint/ReadinessPanel';
import OverviewTab from '@/components/workshop/blueprint/OverviewTab';
import WorldMapTab from '@/components/workshop/world/WorldMapTab';
import FactionTab from '@/components/workshop/faction/FactionTab';
import RaceTab from '@/components/workshop/race/RaceTab';
import SpellTab from '@/components/workshop/spell/SpellTab';
import ClassTab from '@/components/workshop/class/ClassTab';
import ItemTab from '@/components/workshop/item/ItemTab';
import NpcTab from '@/components/workshop/npc/NpcTab';
import MonsterTab from '@/components/workshop/monster/MonsterTab';

// constants
import { EditorTabEnum } from '@/constants/workshopRules';
import { palette } from '@/constants/theme';

export default function BlueprintEditor(): React.JSX.Element {
  const {
    blueprintId,
    contentPath,
    classFormPath,
    blueprint,
    activeTab,
    guard,
    reload,
    handleTabChange,
    handleCreateCampaign,
    handleBack,
  } = useBlueprintEditor();
  const { t } = useTranslation();

  if (!blueprint || blueprint.id !== blueprintId) return <BlueprintPageSkeleton />;

  const moduleProps = { contentPath, guard, onChanged: reload };

  // Spells come before Classes because classes pick from them
  const tabs = [
    { key: EditorTabEnum.OVERVIEW, children: <OverviewTab blueprint={blueprint} guard={guard} onChanged={reload} /> },
    { key: EditorTabEnum.WORLD, children: <WorldMapTab {...moduleProps} world={blueprint.world} /> },
    { key: EditorTabEnum.FACTIONS, children: <FactionTab {...moduleProps} /> },
    { key: EditorTabEnum.RACES, children: <RaceTab {...moduleProps} /> },
    { key: EditorTabEnum.SPELLS, children: <SpellTab {...moduleProps} /> },
    { key: EditorTabEnum.CLASSES, children: <ClassTab contentPath={contentPath} classFormPath={classFormPath} onChanged={reload} /> },
    { key: EditorTabEnum.ITEMS, children: <ItemTab {...moduleProps} /> },
    { key: EditorTabEnum.NPCS, children: <NpcTab {...moduleProps} /> },
    { key: EditorTabEnum.MONSTERS, children: <MonsterTab {...moduleProps} /> },
  ];

  return (
    <div>
      <Button type="text" icon={<ArrowLeftOutlined />} onClick={handleBack} style={styles.back}>
        {t('workshop.backToWorkshop')}
      </Button>
      <header style={styles.header}>
        <div style={styles.heading}>
          <Tag color={blueprint.isReady ? 'success' : 'gold'}>
            {t(blueprint.isReady ? 'workshop.ready' : 'workshop.notReady')}
          </Tag>
          <h1 style={styles.title}>{blueprint.name}</h1>
        </div>
        <Tooltip title={blueprint.isReady ? undefined : t('workshop.notReadyHint')}>
          <Button
            type="primary"
            size="large"
            icon={<PlayCircleOutlined />}
            disabled={!blueprint.isReady}
            onClick={handleCreateCampaign}
          >
            {t('workshop.createCampaign')}
          </Button>
        </Tooltip>
      </header>

      <ReadinessPanel readiness={blueprint.readiness} onOpenTab={handleTabChange} />

      <div className="tabs-card" style={styles.card}>
        <Tabs
          activeKey={activeTab}
          onChange={handleTabChange}
          destroyOnHidden
          items={tabs.map((tab) => ({ ...tab, label: t(`workshop.tabs.${tab.key}`) }))}
          className="workshop-tabs"
        />
      </div>
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  back: { color: palette.inkMuted, padding: '0 8px', marginLeft: '-8px', marginBottom: '16px' },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    gap: '16px',
    marginBottom: '24px',
  },
  heading: { minWidth: 0 },
  title: {
    fontFamily: 'var(--font-display)',
    fontSize: 'clamp(34px, 4.5vw, 50px)',
    lineHeight: 1.1,
    color: palette.ink,
    marginTop: '8px',
    overflowWrap: 'anywhere',
  },
  card: {
    background: palette.surface,
    border: `1px solid ${palette.border}`,
    borderRadius: '24px',
    padding: '4px 8px 8px',
  },
};
