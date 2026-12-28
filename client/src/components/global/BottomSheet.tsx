import { Drawer } from 'antd';

interface Props {
  isOpen: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

/** A panel that slides up from the bottom, for things the phone view has no room to keep on the page */
export default function BottomSheet({ isOpen, title, onClose, children }: Props): React.JSX.Element {
  return (
    <Drawer
      open={isOpen}
      placement="bottom"
      size="80dvh"
      title={title}
      onClose={onClose}
      rootClassName="bottom-sheet"
    >
      {children}
    </Drawer>
  );
}
