// components
import DetailList from '@/components/workshop/shared/DetailList';

interface Props {
  lore: { title: string; content: string | null } | null;
}

/** Lore is optional, so nothing is shown when there is none */
export default function LoreDetails({ lore }: Props): React.JSX.Element | null {
  if (!lore) return null;

  return <DetailList items={[{ label: lore.title, value: lore.content }]} />;
}
