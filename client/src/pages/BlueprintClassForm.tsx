import { Button, Form, Tabs } from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import useBlueprintClassForm, { ClassSectionEnum } from '@/hooks/workshop/useBlueprintClassForm';

// components
import BlueprintPageSkeleton from '@/components/workshop/shared/BlueprintPageSkeleton';
import ClassBasicsSection from '@/components/workshop/class/ClassBasicsSection';
import ClassSpellcastingSection from '@/components/workshop/class/ClassSpellcastingSection';
import ClassFeaturesSection from '@/components/workshop/class/ClassFeaturesSection';
import ClassResourcesSection from '@/components/workshop/class/ClassResourcesSection';
import ClassSpellsSection from '@/components/workshop/class/ClassSpellsSection';

// constants
import { palette } from '@/constants/theme';

interface Props {
  /** Edits a class of a campaign instead of a blueprint */
  isCampaign?: boolean;
}

export default function BlueprintClassForm({ isCampaign = false }: Props): React.JSX.Element {
  const {
    form,
    initialValues,
    spells,
    isNew,
    section,
    saving,
    setSection,
    handleFinish,
    handleFinishFailed,
    handleValuesChange,
    handleBack,
  } = useBlueprintClassForm(isCampaign);
  const { t } = useTranslation();

  if (!initialValues) return <BlueprintPageSkeleton />;

  const sections = [
    { key: ClassSectionEnum.BASICS, children: <ClassBasicsSection /> },
    { key: ClassSectionEnum.SPELLCASTING, children: <ClassSpellcastingSection /> },
    { key: ClassSectionEnum.FEATURES, children: <ClassFeaturesSection /> },
    { key: ClassSectionEnum.RESOURCES, children: <ClassResourcesSection /> },
    { key: ClassSectionEnum.SPELLS, children: <ClassSpellsSection spells={spells} /> },
  ];

  return (
    <div>
      <Button type="text" icon={<ArrowLeftOutlined />} onClick={handleBack} style={styles.back}>
        {t(isCampaign ? 'campaignDetail.edit.backToCampaign' : 'workshop.backToBlueprint')}
      </Button>
      <header style={styles.header}>
        <h1 style={styles.title}>{t(isNew ? 'workshop.modules.class.add' : 'workshop.modules.class.edit')}</h1>
        <Button type="primary" size="large" loading={saving} onClick={form.submit}>
          {t('workshop.save')}
        </Button>
      </header>
      <Form
        form={form}
        layout="vertical"
        initialValues={initialValues}
        onFinish={handleFinish}
        onFinishFailed={handleFinishFailed}
        onValuesChange={handleValuesChange}
        className="tabs-card"
        style={styles.card}
      >
        {/* Every section stays mounted, so saving checks all of them */}
        <Tabs
          activeKey={section}
          onChange={setSection}
          items={sections.map((item) => ({
            ...item,
            label: t(`workshop.classSections.${item.key}`),
            forceRender: true,
          }))}
        />
      </Form>
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  back: { color: palette.inkMuted, padding: '0 8px', marginLeft: '-8px', marginBottom: '12px' },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '16px',
    marginBottom: '20px',
  },
  title: { fontSize: '40px', color: palette.ink },
  card: {
    background: palette.surface,
    border: `1px solid ${palette.border}`,
    borderRadius: '20px',
    padding: '8px 24px 24px',
  },
};
