import { PlusOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';

// interfaces
import type { BlueprintSummary } from '@/models/workshopInterfaces';

const MAX_BLUEPRINTS = 3;

interface Props {
  blueprints: BlueprintSummary[];
  onOpen: (blueprint: BlueprintSummary) => void;
  onCreate: () => void;
}

export default function DashboardWorkshop({ blueprints, onOpen, onCreate }: Props): React.JSX.Element {
  const { t } = useTranslation();

  return (
    <div className="home-workshop">
      {blueprints.slice(0, MAX_BLUEPRINTS).map((blueprint) => (
        <button key={blueprint.id} type="button" className="home-blueprint" onClick={() => onOpen(blueprint)}>
          <span className={blueprint.isReady ? 'pill pill-success' : 'pill'}>
            {t(blueprint.isReady ? 'dashboard.workshop.ready' : 'dashboard.workshop.draft')}
          </span>
          <span className="home-row-title">{blueprint.name}</span>
          <span className="home-row-detail">
            {blueprint.worldDescription || blueprint.themePrompt || t('dashboard.workshop.noDescription')}
          </span>
        </button>
      ))}
      <button type="button" className="home-blueprint home-blueprint-new" onClick={onCreate}>
        <PlusOutlined />
        <span className="home-row-title">{t('dashboard.workshop.create')}</span>
        <span className="home-row-detail">{t('dashboard.workshop.createText')}</span>
      </button>
    </div>
  );
}
