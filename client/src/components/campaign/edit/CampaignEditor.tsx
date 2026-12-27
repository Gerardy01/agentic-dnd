import { Alert, Tabs } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';
import useCampaignEditor from '@/hooks/campaign/edit/useCampaignEditor';

// components
import CampaignTabSkeleton from '@/components/campaign/detail/CampaignTabSkeleton';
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

interface Props {
  campaignId: number;
  onChanged: () => void;
}

/** The Workshop's tabs and forms on the content of a campaign whose adventure has not started */
export default function CampaignEditor({ campaignId, onChanged }: Props): React.JSX.Element {
  const { contentPath, classFormPath, world, loading, activeTab, guard, handleTabChange, handleChanged } =
    useCampaignEditor(campaignId, onChanged);
  const { t } = useTranslation();

  if (loading) {
    return (
      <div style={styles.skeleton}>
        <CampaignTabSkeleton variant="map" />
      </div>
    );
  }

  const moduleProps = { contentPath, guard, onChanged: handleChanged };

  // Spells come before Classes because classes pick from them
  const tabs = [
    { key: EditorTabEnum.WORLD, children: <WorldMapTab {...moduleProps} world={world} hasPlaceTypes={false} /> },
    { key: EditorTabEnum.FACTIONS, children: <FactionTab {...moduleProps} /> },
    { key: EditorTabEnum.RACES, children: <RaceTab {...moduleProps} /> },
    { key: EditorTabEnum.SPELLS, children: <SpellTab {...moduleProps} /> },
    {
      key: EditorTabEnum.CLASSES,
      children: <ClassTab contentPath={contentPath} classFormPath={classFormPath} onChanged={handleChanged} />,
    },
    { key: EditorTabEnum.ITEMS, children: <ItemTab {...moduleProps} /> },
    { key: EditorTabEnum.NPCS, children: <NpcTab {...moduleProps} /> },
    { key: EditorTabEnum.MONSTERS, children: <MonsterTab {...moduleProps} /> },
  ];

  return (
    <>
      <Alert type="info" showIcon title={t('campaignDetail.edit.hint')} style={styles.hint} />
      <Tabs
        activeKey={activeTab}
        onChange={handleTabChange}
        destroyOnHidden
        items={tabs.map((tab) => ({ ...tab, label: t(`workshop.tabs.${tab.key}`) }))}
        className="workshop-tabs"
      />
    </>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  hint: { margin: '16px 16px 4px' },
  skeleton: { padding: '16px' },
};
