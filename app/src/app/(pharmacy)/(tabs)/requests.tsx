import { PlaceholderScreen } from '@/components';

export default function RequestsScreen() {
  return (
    <PlaceholderScreen
      title="Requests"
      subtitle="New, Replied and Reserved"
      back={false}
      inTabs
      links={[
        { label: 'Verify a request', href: '/verify' },
        { label: 'Registration', href: '/register' },
        { label: 'Pending approval', href: '/pending' },
      ]}
    />
  );
}
