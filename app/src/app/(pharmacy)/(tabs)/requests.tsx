import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  Badge,
  Card,
  EmptyState,
  Icon,
  SegmentedControl,
  Text,
  Toggle,
  type BadgeTone,
} from '@/components';
import { useNow } from '@/hooks/useNow';
import { errorMessage } from '@/lib/errors';
import { formatClockTime, formatCountdown, formatKm, formatRupees } from '@/lib/format';
import { setAcceptingRequests } from '@/services/pharmacy';
import { listInbox, patientLabel, type InboxRequest } from '@/services/pharmacyInbox';
import { useAuthStore } from '@/stores/authStore';
import { shared, spacing, useRoleTheme } from '@/theme';
import type { QuoteVerdict } from '@/types/models';

type Tab = 'new' | 'replied' | 'reserved';

const VERDICT_BADGE: Record<QuoteVerdict, { label: string; tone: BadgeTone }> = {
  verified: { label: 'Verified', tone: 'success' },
  corrected: { label: 'Corrected', tone: 'success' },
  unreadable: { label: 'Unreadable', tone: 'danger' },
};

function tabOf(request: InboxRequest, now: number): Tab | null {
  const reservation = request.reservation;
  if (reservation && reservation.status !== 'expired') return 'reserved';
  if (request.quote) return 'replied';
  if (request.status === 'sent' && new Date(request.expires_at).getTime() > now) return 'new';
  return null;
}

function PatientLabel({ requestId }: { requestId: string }) {
  const label = useQuery({
    queryKey: ['patient-label', requestId],
    queryFn: () => patientLabel(requestId),
    staleTime: Infinity,
  });
  return (
    <Text variant="bodyStrong" numberOfLines={1}>
      {label.data ?? 'Patient'}
    </Text>
  );
}

function RequestCard({ request, now }: { request: InboxRequest; now: number }) {
  const theme = useRoleTheme();
  const tab = tabOf(request, now);
  const distance = formatKm(request.distance_km);
  const remaining = new Date(request.expires_at).getTime() - now;

  return (
    <Card
      onPress={
        tab === 'new'
          ? () => router.push({ pathname: '/verify', params: { requestId: request.id } })
          : undefined
      }
      accessibilityLabel="Open prescription"
    >
      <View style={styles.cardTop}>
        <View style={styles.flex}>
          <PatientLabel requestId={request.id} />
          <Text variant="caption" color={shared.textSecondary}>
            {request.itemCount} {request.itemCount === 1 ? 'medicine' : 'medicines'}
            {distance ? ` · ${distance} away` : ''}
          </Text>
        </View>
        {tab === 'new' ? (
          <View style={styles.countdown}>
            <Icon name="clock" size={14} color={remaining < 3 * 60_000 ? shared.danger : theme.accent} />
            <Text variant="label" color={remaining < 3 * 60_000 ? shared.danger : theme.accent}>
              Reply in {formatCountdown(remaining)}
            </Text>
          </View>
        ) : null}
      </View>

      {tab === 'new' && request.unclearCount > 0 ? (
        <Badge
          label={`${request.unclearCount} unclear ${request.unclearCount === 1 ? 'line' : 'lines'}`}
          tone="warning"
          icon="alert-triangle"
        />
      ) : null}

      {tab === 'replied' && request.quote ? (
        <View style={styles.meta}>
          <Badge {...VERDICT_BADGE[request.quote.verdict]} />
          {request.quote.verdict !== 'unreadable' ? (
            <Text variant="bodyStrong" color={shared.price}>
              {formatRupees(request.quote.total_price)}
            </Text>
          ) : null}
          <Text variant="caption" color={shared.textSecondary}>
            Replied {formatClockTime(request.quote.created_at)}
          </Text>
        </View>
      ) : null}

      {tab === 'reserved' && request.reservation ? (
        <View style={styles.meta}>
          <Text variant="heading" color={theme.accent}>
            {request.reservation.pickup_code}
          </Text>
          {request.reservation.status === 'collected' ? (
            <Badge label="Handed over" tone="success" icon="check" />
          ) : (
            <Badge label={`Held until ${formatClockTime(request.reservation.held_until)}`} tone="info" />
          )}
        </View>
      ) : null}
    </Card>
  );
}

export default function RequestsScreen() {
  const theme = useRoleTheme();
  const pharmacy = useAuthStore((s) => s.pharmacy);
  const setPharmacy = useAuthStore((s) => s.setPharmacy);
  const [tab, setTab] = useState<Tab>('new');
  const [toggling, setToggling] = useState(false);
  const now = useNow(1000);

  const inbox = useQuery({
    queryKey: ['inbox', pharmacy?.id],
    queryFn: () => listInbox(pharmacy?.id ?? ''),
    enabled: Boolean(pharmacy),
  });

  const all = inbox.data ?? [];
  const counts: Record<Tab, number> = { new: 0, replied: 0, reserved: 0 };
  for (const request of all) {
    const t = tabOf(request, now);
    if (t) counts[t] += 1;
  }
  const visible = all.filter((r) => tabOf(r, now) === tab);

  const toggleOpen = async (open: boolean) => {
    if (!pharmacy) return;
    setToggling(true);
    try {
      setPharmacy(await setAcceptingRequests(pharmacy.id, open));
    } catch (error) {
      Alert.alert('Could not update', errorMessage(error));
    } finally {
      setToggling(false);
    }
  };

  const emptyText: Record<Tab, { title: string; message: string }> = {
    new: {
      title: 'No new prescriptions',
      message: pharmacy?.accepting_requests
        ? 'New requests from nearby patients appear here instantly.'
        : 'You are paused. Turn on Open to receive requests.',
    },
    replied: { title: 'No replies waiting', message: 'Replies you send appear here until reserved.' },
    reserved: { title: 'No reservations yet', message: 'Reserved orders and pickup codes show here.' },
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.background }]} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text variant="title" numberOfLines={1}>
            {pharmacy?.name ?? 'Requests'}
          </Text>
          <Badge label="Verified pharmacy" tone="success" icon="shield" />
        </View>
        <View style={styles.openToggle}>
          <Text variant="label" color={pharmacy?.accepting_requests ? theme.accent : shared.textSecondary}>
            {pharmacy?.accepting_requests ? 'Open' : 'Paused'}
          </Text>
          <Toggle
            value={pharmacy?.accepting_requests ?? false}
            onValueChange={(value) => void toggleOpen(value)}
            disabled={!pharmacy || toggling}
            accessibilityLabel="Accepting requests"
          />
        </View>
      </View>

      <View style={styles.tabs}>
        <SegmentedControl<Tab>
          options={[
            { value: 'new', label: `New (${counts.new})` },
            { value: 'replied', label: `Replied (${counts.replied})` },
            { value: 'reserved', label: `Reserved (${counts.reserved})` },
          ]}
          value={tab}
          onChange={setTab}
          accessibilityLabel="Request status"
        />
      </View>

      <FlatList
        data={visible}
        keyExtractor={(r) => r.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={inbox.isRefetching}
            onRefresh={() => void inbox.refetch()}
            colors={[theme.accent]}
          />
        }
        renderItem={({ item }) => <RequestCard request={item} now={now} />}
        ListEmptyComponent={
          inbox.isPending ? (
            <ActivityIndicator color={theme.accent} style={styles.loading} />
          ) : inbox.isError ? (
            <EmptyState
              icon="wifi-off"
              title="Could not load requests"
              message={errorMessage(inbox.error)}
              actionLabel="Try again"
              onAction={() => void inbox.refetch()}
            />
          ) : (
            <EmptyState icon="inbox" {...emptyText[tab]} />
          )
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1, gap: spacing.xs },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  openToggle: { alignItems: 'center', gap: 2 },
  tabs: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  list: { padding: spacing.lg, paddingTop: spacing.sm, gap: spacing.md, flexGrow: 1 },
  loading: { marginTop: spacing.xxxl },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  countdown: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  meta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
});
