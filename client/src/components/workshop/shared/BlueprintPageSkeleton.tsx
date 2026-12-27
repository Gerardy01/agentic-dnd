import { Skeleton } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';

// constants
import { palette } from '@/constants/theme';

/** Stands in for the blueprint editor and the class page: a heading over a card of tabs */
export default function BlueprintPageSkeleton(): React.JSX.Element {
  const { t } = useTranslation();

  return (
    <div aria-busy="true" aria-label={t('global.loading')}>
      <Skeleton.Button active size="small" style={styles.back} />
      <div style={styles.header}>
        <Skeleton.Input active size="large" style={styles.title} />
        <Skeleton.Button active size="large" style={styles.action} />
      </div>
      <div style={styles.card}>
        <div style={styles.tabs}>
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton.Button active size="small" key={index} />
          ))}
        </div>
        <Skeleton active title={{ width: '30%' }} paragraph={{ rows: 4 }} />
        <Skeleton active title={{ width: '20%' }} paragraph={{ rows: 3 }} />
      </div>
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  back: { width: '160px', marginBottom: '20px' },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '16px',
    marginBottom: '24px',
  },
  title: { width: 'min(320px, 100%)', height: '52px' },
  action: { width: '220px' },
  card: {
    background: palette.surface,
    border: `1px solid ${palette.border}`,
    borderRadius: '24px',
    padding: '24px',
  },
  tabs: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '24px',
    paddingBottom: '16px',
    marginBottom: '24px',
    borderBottom: `1px solid ${palette.border}`,
  },
};
