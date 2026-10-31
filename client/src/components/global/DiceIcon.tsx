import Icon from '@ant-design/icons';
import type { GetProps } from 'antd';

type DiceIconProps = Partial<GetProps<typeof Icon>>;

function DiceSvg(): React.JSX.Element {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <g fill="currentColor" stroke="none">
        <circle cx="8" cy="8" r="1.5" />
        <circle cx="16" cy="8" r="1.5" />
        <circle cx="12" cy="12" r="1.5" />
        <circle cx="8" cy="16" r="1.5" />
        <circle cx="16" cy="16" r="1.5" />
      </g>
    </svg>
  );
}

export default function DiceIcon(props: DiceIconProps): React.JSX.Element {
  return <Icon component={DiceSvg} {...props} />;
}
