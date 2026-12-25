// constants
import { palette } from '@/constants/theme';

export interface Detail {
  label: string;
  value: React.ReactNode;
}

/** Saved values, read only. An empty one shows a dash, so it is clear nothing was written. */
export default function DetailList({ items }: { items: Detail[] }): React.JSX.Element {
  return (
    <dl style={styles.list}>
      {items.map(({ label, value }) => (
        <div key={label}>
          <dt style={styles.label}>{label}</dt>
          <dd style={styles.value}>{value || '—'}</dd>
        </div>
      ))}
    </dl>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  list: { display: 'flex', flexDirection: 'column', gap: '14px', margin: '0 0 16px' },
  label: { color: palette.inkMuted, fontSize: '12px', letterSpacing: '1.5px', textTransform: 'uppercase' },
  value: { color: palette.ink, margin: '2px 0 0', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' },
};
