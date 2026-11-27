import { PlaceholderScreen } from '@/components';

export default function RepliesScreen() {
  return (
    <PlaceholderScreen
      title="Pharmacy replies"
      subtitle="Compare availability, price and distance"
      links={[{ label: 'Reserve', href: '/reserved' }]}
    />
  );
}
