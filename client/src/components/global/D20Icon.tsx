import Icon from '@ant-design/icons';
import type { GetProps } from 'antd';

/** A twenty-sided die, the mark of the app. public/favicon.svg draws the same shape. */
function D20Svg() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d="M12 1.5 21 6.75v10.5L12 22.5 3 17.25V6.75Z" />
      <path d="M12 6.5 17.2 15.5H6.8Z" />
      <path d="M12 1.5v5M3 6.75l9-.25 9 .25M3 6.75l3.8 8.75L3 17.25M21 6.75l-3.8 8.75 3.8 1.75M6.8 15.5l5.2 7 5.2-7" />
    </svg>
  );
}

export default function D20Icon(props: Omit<GetProps<typeof Icon>, 'component'>) {
  return <Icon component={D20Svg} {...props} />;
}
