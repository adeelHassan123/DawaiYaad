import { PlaceholderScreen } from '@/components';

export default function ScheduleScreen() {
  return (
    <PlaceholderScreen
      title="Schedule"
      subtitle="Daily alarms and course length"
      links={[{ label: 'Alarm (full screen)', href: '/alarm' }]}
    />
  );
}
