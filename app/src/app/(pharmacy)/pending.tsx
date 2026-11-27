import { AppHeader, Card, Screen, StatusTimeline, Text } from '@/components';
import { shared } from '@/theme';

export default function PharmacyPendingScreen() {
  return (
    <Screen header={<AppHeader title="Pending approval" subtitle="We are reviewing your documents" />}>
      <Card>
        <StatusTimeline
          steps={[
            { label: 'Submitted', description: 'Documents received', state: 'done' },
            { label: 'Under review', description: 'An admin is checking your license', state: 'current' },
            { label: 'Approved', state: 'upcoming' },
          ]}
        />
      </Card>
      <Text variant="caption" color={shared.textSecondary}>
        Placeholder. The admin note will appear here.
      </Text>
    </Screen>
  );
}
