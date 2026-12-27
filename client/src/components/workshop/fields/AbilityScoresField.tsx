import { Form, InputNumber } from 'antd';

// hooks
import useOptions from '@/hooks/workshop/useOptions';

// constants
import { ABILITIES } from '@/constants/workshopRules';

interface Props {
  /** Path of the AbilityScores object in the form */
  name: string[];
}

export default function AbilityScoresField({ name }: Props): React.JSX.Element {
  const { labelOf } = useOptions();

  return (
    <div style={styles.grid}>
      {ABILITIES.map((ability) => (
        <Form.Item key={ability} name={[...name, ability]} label={labelOf(ability)} rules={[{ required: true }]}>
          <InputNumber min={1} max={30} precision={0} style={styles.input} />
        </Form.Item>
      ))}
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', columnGap: '10px' },
  input: { width: '100%' },
};
