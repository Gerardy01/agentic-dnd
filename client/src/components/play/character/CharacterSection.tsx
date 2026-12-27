// constants
import { palette } from '@/constants/theme';

interface Props {
  title: string;
  extra?: React.ReactNode;
  children: React.ReactNode;
}

/** A titled block inside a character menu tab. */
export default function CharacterSection({ title, extra, children }: Props): React.JSX.Element {
  return (
    <section style={styles.section}>
      <div style={styles.header}>
        <h3 style={styles.title}>{title}</h3>
        {extra}
      </div>
      {children}
    </section>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  section: {
    marginBottom: '20px',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: '8px',
    marginBottom: '8px',
  },
  title: {
    fontFamily: 'var(--font-display)',
    fontSize: '18px',
    color: palette.ink,
    margin: 0,
  },
};
