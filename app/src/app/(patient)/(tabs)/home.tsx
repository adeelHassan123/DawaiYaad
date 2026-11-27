import { PlaceholderScreen } from '@/components';

export default function PatientHomeScreen() {
  return (
    <PlaceholderScreen
      title="Home"
      subtitle="Latest prescription, next dose, today's doses"
      back={false}
      inTabs
      links={[
        { label: 'Scan a prescription', href: '/scan' },
        { label: 'Schedule', href: '/schedule' },
        { label: 'Alarm (full screen)', href: '/alarm' },
      ]}
    />
  );
}
