import type { ReactNode } from 'react';
import { Button } from 'antd';
import { RightOutlined } from '@ant-design/icons';

interface Props {
  title: string;
  action?: { label: string; onClick: () => void };
  children: ReactNode;
}

export default function DashboardSection({ title, action, children }: Props): React.JSX.Element {
  return (
    <section className="home-section">
      <div className="home-section-head">
        <h2>{title}</h2>
        {action && (
          <Button type="link" onClick={action.onClick}>
            {action.label} <RightOutlined />
          </Button>
        )}
      </div>
      {children}
    </section>
  );
}
