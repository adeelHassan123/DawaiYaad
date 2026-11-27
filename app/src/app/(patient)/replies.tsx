import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppHeader, Badge, Button, Card, EmptyState, Screen, Text } from '@/components';
import { errorMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { listRequests, type SentRequest } from '@/services/requests';
import { shared, spacing, useRoleTheme } from '@/theme';

function RequestRow({ request }: { request: SentRequest }) {
  const theme = useRoleTheme();
  const name = request.pharmacy?.name ?? 'Pharmacy';

  return (
    <Card>
      <View style={styles.row}>
        <View style={styles.body}>
          <Text variant="bodyStrong" numberOfLines={1}>
            {name}
          </Text>
          {request.pharmacy?.address ? (
            <Text variant="caption" color={shared.textSecondary} numberOfLines={1}>
              {request.pharmacy.address}
            </Text>
          ) : null}
          {request.pharmacy?.is_demo ? <Badge label="Demo · replies automatically" tone="info" /> : null}
        </View>
        {request.status === 'sent' ? (
          <View style={styles.checking} accessibilityLabel={`${name} is checking`}>
            <ActivityIndicator size="small" color={theme.accent} />
            <Text variant="caption" color={shared.textSecondary}>
              Checking…
            </Text>
          </View>
        ) : request.status === 'replied' ? (
          <Badge label="Replied" tone="success" icon="check" />
        ) : (
          <Badge label="No reply" tone="neutral" />
        )}
      </View>
    </Card>
  );
}

export default function RepliesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const requests = useQuery({
    queryKey: ['requests', id],
    queryFn: () => listRequests(id),
    enabled: Boolean(id),
  });

  useEffect(() => {
    if (!id) return;
    const channel = supabase
      .channel(`requests:${id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'requests', filter: `prescription_id=eq.${id}` },
        () => void queryClient.invalidateQueries({ queryKey: ['requests', id] }),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [id, queryClient]);

  const rows = requests.data ?? [];
  const title = rows.length === 1 ? 'Sent to 1 pharmacy' : `Sent to ${rows.length} pharmacies`;

  return (
    <Screen
      header={<AppHeader title={requests.data ? title : 'Pharmacy replies'} onBack={() => router.replace('/home')} />}
      footer={<Button label="Back to home" variant="secondary" onPress={() => router.replace('/home')} />}
    >
      {requests.isPending ? (
        <ActivityIndicator style={styles.loading} />
      ) : requests.isError ? (
        <EmptyState
          icon="wifi-off"
          title="Could not load replies"
          message={errorMessage(requests.error)}
          actionLabel="Try again"
          onAction={() => void requests.refetch()}
        />
      ) : (
        <>
          <Card style={styles.note}>
            <Text variant="caption" color={shared.textSecondary}>
              A licensed pharmacist compares your photo with the medicine list. Replies usually
              arrive within 15 minutes, and this screen updates by itself.
            </Text>
          </Card>
          {rows.map((request) => (
            <RequestRow key={request.id} request={request} />
          ))}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: spacing.xxxl },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  body: { flex: 1, gap: spacing.xs },
  checking: { alignItems: 'center', gap: 2 },
  note: { backgroundColor: 'transparent' },
});
