import { PlaceholderScreen } from '@/components';

export default function PrescriptionsScreen() {
  return (
    <PlaceholderScreen
      title="Prescriptions"
      subtitle="All your scanned prescriptions"
      back={false}
      inTabs
      links={[
        { label: 'Replies', href: '/replies' },
        { label: 'Reserved', href: '/reserved' },
      ]}
    />
  );
}
