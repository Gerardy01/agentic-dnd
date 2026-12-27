import { Alert, Button } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';
import useReadinessPanel from '@/hooks/workshop/blueprint/useReadinessPanel';

// interfaces
import type { BlueprintDetail, ReadinessIssue } from '@/models/workshopInterfaces';

interface Props {
  readiness: BlueprintDetail['readiness'];
  onOpenTab: (tab: string) => void;
}

export default function ReadinessPanel({ readiness, onOpenTab }: Props): React.JSX.Element | null {
  const { messageOf } = useReadinessPanel();
  const { t } = useTranslation();

  const list = (issues: ReadinessIssue[]): React.JSX.Element => (
    <ul style={styles.list}>
      {issues.map((issue) => (
        <li key={`${issue.code}-${JSON.stringify(issue.params)}`}>
          <Button type="link" style={styles.link} onClick={() => onOpenTab(issue.module)}>
            {messageOf(issue)}
          </Button>
        </li>
      ))}
    </ul>
  );

  if (!readiness.blockers.length && !readiness.warnings.length) return null;

  return (
    <div style={styles.panel}>
      {readiness.blockers.length > 0 && (
        <Alert type="error" title={t('workshop.blockers')} description={list(readiness.blockers)} />
      )}
      {readiness.warnings.length > 0 && (
        <Alert type="warning" title={t('workshop.warnings')} description={list(readiness.warnings)} />
      )}
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  panel: { display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '20px' },
  list: { listStyle: 'none' },
  link: { padding: 0, height: 'auto', whiteSpace: 'normal', textAlign: 'left' },
};
