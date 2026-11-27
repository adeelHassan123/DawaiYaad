import { PlaceholderScreen } from '@/components';

export default function ReviewScreen() {
  return (
    <PlaceholderScreen
      title="Review medicines"
      subtitle="Check and edit what we read"
      links={[
        { label: 'Choose pharmacies', href: '/choose-pharmacies' },
        { label: 'Skip verification, set alarms', href: '/schedule' },
      ]}
    />
  );
}
