import { PlaceholderScreen } from '@/components';

export default function AlarmsScreen() {
  return (
    <PlaceholderScreen
      title="Alarms"
      subtitle="Your daily medicine alarms"
      back={false}
      inTabs
      links={[
        { label: 'Schedule', href: '/schedule' },
        { label: 'Alarm (full screen)', href: '/alarm' },
      ]}
    />
  );
}
