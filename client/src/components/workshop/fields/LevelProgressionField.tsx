import { Button, InputNumber } from 'antd';
import { ArrowDownOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import useLevelProgressionField from '@/hooks/workshop/useLevelProgressionField';

// constants
import { palette } from '@/constants/theme';

// interfaces
import type { LevelValue } from '@/models/workshopInterfaces';

interface Props {
  value?: LevelValue[] | null;
  onChange?: (value: LevelValue[]) => void;
}

/** One value for each of levels 1-20 */
export default function LevelProgressionField({ value, onChange }: Props): React.JSX.Element {
  const { cells, activeLevel, setActiveLevel, handleChangeAt, handleFillDown } = useLevelProgressionField(
    value,
    onChange
  );
  const { t } = useTranslation();

  return (
    <div>
      <div style={styles.grid}>
        {cells.map((cell) => (
          <label key={cell.level} style={styles.cell}>
            <span style={styles.level}>{cell.level}</span>
            <InputNumber
              min={0}
              max={999}
              precision={0}
              controls={false}
              value={cell.value}
              style={styles.input}
              onFocus={() => setActiveLevel(cell.level)}
              onChange={(next) => handleChangeAt(cell.level, next ?? 0)}
            />
          </label>
        ))}
      </div>
      <Button size="small" icon={<ArrowDownOutlined />} onClick={handleFillDown} style={styles.fill}>
        {t('workshop.fields.fillDown', { level: activeLevel })}
      </Button>
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(56px, 1fr))', gap: '6px' },
  cell: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px' },
  level: { fontSize: '11px', color: palette.inkMuted },
  input: { width: '100%' },
  fill: { marginTop: '8px' },
};
