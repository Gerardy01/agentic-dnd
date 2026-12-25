import { useTranslation } from 'react-i18next';

// interfaces
import type { ReadinessIssue } from '@/models/workshopInterfaces';
import type en from '@/constants/locales/en.json';

type IssueKey = keyof (typeof en)['workshop']['issues'];

export default function useReadinessPanel(): { messageOf: (issue: ReadinessIssue) => string } {
  const { t, i18n } = useTranslation();

  return {
    messageOf: ({ code, params }) => {
      // Codes with a count have only their plural forms in en.json
      const key = `workshop.issues.${code}`;
      const values = params ?? {};
      return i18n.exists(key, values) ? String(t(`workshop.issues.${code as IssueKey}`, values)) : code;
    },
  };
}
