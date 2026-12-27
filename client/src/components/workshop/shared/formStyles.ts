import { palette } from '@/constants/theme';

export const formStyles: { [key: string]: React.CSSProperties } = {
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', columnGap: '16px' },
  line: { display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: '8px' },
  stack: { display: 'flex', flexDirection: 'column', gap: '8px' },
  block: { border: `1px solid ${palette.border}`, borderRadius: '12px', padding: '14px 14px 0', marginBottom: '12px' },
  blockHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' },
  heading: { fontSize: '19px', color: palette.ink, margin: '8px 0 12px' },
  hint: { color: palette.inkMuted, fontSize: '13.5px', marginBottom: '12px' },
};
