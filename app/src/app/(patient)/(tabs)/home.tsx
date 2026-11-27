import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, EmptyState, Icon, PrescriptionCard, Text } from '@/components';
import { useDoses } from '@/hooks/useDoses';
import { useNow } from '@/hooks/useNow';
import { usePrescriptionList } from '@/hooks/usePrescriptionList';
import { errorMessage } from '@/lib/errors';
import { formatClockTime } from '@/lib/format';
import { routeForStatus } from '@/services/prescriptions';
import { useAuthStore } from '@/stores/authStore';
import { radii, rolePalettes, shared, spacing, useRoleTheme } from '@/theme';

function greeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function untilLabel(ms: number): string {
  if (ms <= 60_000) return 'now';
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return `in ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `in ${hours} h ${rest} min` : `in ${hours} h`;
}

export default function PatientHomeScreen() {
  const theme = useRoleTheme();
  const profile = useAuthStore((s) => s.profile);
  const now = useNow(30_000);
  const { list, photos } = usePrescriptionList(1);
  const { schedules, logs, today, upcoming, statusOf, toggleTaken } = useDoses(now);
  const [toggling, setToggling] = useState<string | null>(null);

  const latest = list.data?.[0];
  const firstName = profile?.full_name.split(' ')[0];
  const hasSchedules = (schedules.data?.length ?? 0) > 0;

  const todayDoses = today.flatMap((g) => g.doses.map((d) => ({ at: g.at, dose: d })));
  const takenCount = todayDoses.filter(({ at, dose }) => statusOf(dose.alarmId, at) === 'taken').length;
  const next = upcoming.find(
    (g) =>
      g.at.getTime() >= now - 30 * 60_000 &&
      g.doses.some((d) => !['taken', 'skipped'].includes(statusOf(d.alarmId, g.at) ?? '')),
  );

  const refreshing = list.isRefetching || schedules.isRefetching || logs.isRefetching;
  const refresh = () => {
    void list.refetch();
    void schedules.refetch();
    void logs.refetch();
  };

  const tick = async (alarmId: string, at: Date) => {
    const key = `${alarmId}|${at.getTime()}`;
    setToggling(key);
    try {
      await toggleTaken(alarmId, at);
    } catch (error) {
      Alert.alert('Could not update', errorMessage(error));
    } finally {
      setToggling(null);
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.background }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} colors={[theme.accent]} />}
      >
        <Text variant="title">
          {greeting(new Date(now).getHours())}
          {firstName ? `, ${firstName}` : ''}
        </Text>

        {schedules.isPending ? <ActivityIndicator color={theme.accent} /> : null}

        {next ? (
          <View style={[styles.nextCard, { backgroundColor: rolePalettes.patient.accent }]}>
            <Text variant="label" color="rgba(255,255,255,0.85)">
              Next dose · {untilLabel(next.at.getTime() - now)}
            </Text>
            <Text variant="display" color={shared.white}>
              {formatClockTime(next.at.toISOString())}
            </Text>
            {next.doses.map((d) => (
              <Text key={d.alarmId} variant="bodyStrong" color={shared.white}>
                {[d.name, d.strength].filter(Boolean).join(' ')} · {d.amountLabel}
              </Text>
            ))}
          </View>
        ) : null}

        {hasSchedules ? (
          <Card>
            <View style={styles.rowBetween}>
              <Text variant="heading">Today</Text>
              <Text variant="bodyStrong" color={theme.accent}>
                {takenCount} of {todayDoses.length} taken
              </Text>
            </View>
            <View style={styles.track}>
              <View
                style={[
                  styles.fill,
                  {
                    backgroundColor: theme.accent,
                    width: `${todayDoses.length ? Math.round((takenCount / todayDoses.length) * 100) : 0}%`,
                  },
                ]}
              />
            </View>
            {todayDoses.length === 0 ? (
              <Text color={shared.textSecondary}>No doses due today.</Text>
            ) : null}
            {todayDoses.map(({ at, dose }) => {
              const status = statusOf(dose.alarmId, at);
              const taken = status === 'taken';
              const key = `${dose.alarmId}|${at.getTime()}`;
              return (
                <View key={key} style={styles.doseRow}>
                  <Text variant="label" color={shared.textSecondary} style={styles.time}>
                    {formatClockTime(at.toISOString())}
                  </Text>
                  <View style={styles.flex}>
                    <Text variant="bodyStrong" color={taken ? shared.textMuted : shared.text}>
                      {[dose.name, dose.strength].filter(Boolean).join(' ')}
                    </Text>
                    <Text variant="caption" color={shared.textSecondary}>
                      {dose.amountLabel} · {dose.timingLabel}
                      {status && !taken ? ` · ${status}` : ''}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => void tick(dose.alarmId, at)}
                    disabled={toggling === key}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: taken }}
                    accessibilityLabel={`${dose.name} at ${formatClockTime(at.toISOString())}, ${taken ? 'taken' : 'not taken'}`}
                    style={[
                      styles.tick,
                      taken ? { backgroundColor: theme.accent, borderColor: theme.accent } : { borderColor: shared.border },
                    ]}
                  >
                    {toggling === key ? (
                      <ActivityIndicator size="small" color={taken ? shared.white : theme.accent} />
                    ) : (
                      <Icon name="check" size={20} color={taken ? shared.white : shared.border} />
                    )}
                  </Pressable>
                </View>
              );
            })}
          </Card>
        ) : !schedules.isPending ? (
          <Card>
            <Text variant="heading">No reminders yet</Text>
            <Text color={shared.textSecondary}>
              Scan a prescription, then start reminders. Your doses for the day will show here.
            </Text>
            <Button label="Scan prescription" icon="camera" onPress={() => router.push('/scan')} />
          </Card>
        ) : null}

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
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md },
  flex: { flex: 1, gap: 2 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  nextCard: { borderRadius: radii.card, padding: spacing.xl, gap: spacing.xs },
  track: { height: 8, borderRadius: radii.chip, backgroundColor: shared.border, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radii.chip },
  doseRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs },
  time: { width: 68 },
  tick: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
