import { PlaceholderScreen } from '@/components';

export default function ReservedScreen() {
  return (
    <PlaceholderScreen
      title="Reserved"
      subtitle="Show this QR code at the counter"
      links={[{ label: 'Schedule', href: '/schedule' }]}
    />
  );
}
