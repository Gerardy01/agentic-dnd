import { Card, Col, Row, Skeleton } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';

// constants
import { palette } from '@/constants/theme';

const PLACEHOLDER_COUNT = 6;

interface Props {
  /** The gap of the real grid, so nothing jumps when the cards arrive */
  gutter: number;
}

export default function CardGridSkeleton({ gutter }: Props): React.JSX.Element {
  const { t } = useTranslation();

  return (
    <Row gutter={[gutter, gutter]} aria-busy="true" aria-label={t('global.loading')}>
      {Array.from({ length: PLACEHOLDER_COUNT }, (_, index) => (
        <Col xs={24} md={12} xl={8} key={index}>
          <Card style={styles.card}>
            <Skeleton active title={{ width: '55%' }} paragraph={{ rows: 3 }} />
          </Card>
        </Col>
      ))}
    </Row>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  card: { height: '100%', border: `1px solid ${palette.border}` },
};
