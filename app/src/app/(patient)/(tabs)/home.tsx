import { router } from 'expo-router';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, EmptyState, PrescriptionCard, Text } from '@/components';
import { usePrescriptionList } from '@/hooks/usePrescriptionList';
import { routeForStatus } from '@/services/prescriptions';
import { useAuthStore } from '@/stores/authStore';
import { shared, spacing, useRoleTheme } from '@/theme';

function greeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function PatientHomeScreen() {
  const theme = useRoleTheme();
  const profile = useAuthStore((s) => s.profile);
  const { list, photos } = usePrescriptionList(1);
  const latest = list.data?.[0];
  const firstName = profile?.full_name.split(' ')[0];

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.background }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={list.isRefetching}
            onRefresh={() => void list.refetch()}
            colors={[theme.accent]}
          />
        }
      >
        <Text variant="title">
          {greeting(new Date().getHours())}
          {firstName ? `, ${firstName}` : ''}
        </Text>

        <Text variant="label" color={shared.textSecondary}>
          Latest prescription
        </Text>
        {list.isPending ? (
          <ActivityIndicator color={theme.accent} />
        ) : latest ? (
          <PrescriptionCard
            prescription={latest}
            photoUrl={latest.image_path ? photos[latest.image_path] : undefined}
            onPress={() => router.push(routeForStatus(latest.status, latest.id))}
          />
        ) : (
          <Card>
            <EmptyState
              icon="camera"
              title="Scan your first prescription"
              message="We read it, a pharmacist checks it, and you get Urdu reminders for every dose."
              actionLabel="Scan prescription"
              onAction={() => router.push('/scan')}
            />
          </Card>
        )}

        <Text variant="label" color={shared.textSecondary}>
          Today&apos;s doses
        </Text>
        <Card>
          <Text color={shared.textSecondary}>
            Your doses will appear here once alarms are set for a prescription.
          </Text>
          <Button label="Open alarm preview" variant="ghost" size="sm" onPress={() => router.push('/alarm')} />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md },
});
