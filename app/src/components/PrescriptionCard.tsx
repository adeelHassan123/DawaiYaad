import { Image, StyleSheet, View } from 'react-native';

import { rxStatusBadge } from '@/lib/rxStatus';
import type { PrescriptionSummary } from '@/services/prescriptions';
import { shared, spacing, useRoleTheme } from '@/theme';

import { Badge } from './Badge';
import { Card } from './Card';
import { Icon } from './Icon';
import { Text } from './Text';

interface PrescriptionCardProps {
  prescription: PrescriptionSummary;
  photoUrl?: string;
  onPress: () => void;
}

export function PrescriptionCard({ prescription, photoUrl, onPress }: PrescriptionCardProps) {
  const theme = useRoleTheme();
  const badge = rxStatusBadge(prescription.status, prescription.verified_by_pharmacy_id !== null);
  const date = new Date(prescription.created_at).toLocaleDateString([], {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const count = prescription.medicineCount;

  return (
    <Card
      onPress={onPress}
      accessibilityLabel={`Prescription from ${date}, ${count} medicines, ${badge.label}`}
    >
      <View style={styles.row}>
        {photoUrl ? (
          <Image source={{ uri: photoUrl }} style={styles.thumb} accessibilityIgnoresInvertColors />
        ) : (
          <View style={[styles.thumb, styles.thumbEmpty, { backgroundColor: theme.accentSoft }]}>
            <Icon name="file-text" size={22} color={theme.accent} />
          </View>
        )}
        <View style={styles.body}>
          <Text variant="bodyStrong" numberOfLines={1}>
            {prescription.doctor_name || 'Prescription'}
          </Text>
          <Text variant="caption" color={shared.textSecondary}>
            {date} · {count} {count === 1 ? 'medicine' : 'medicines'}
          </Text>
          <Badge label={badge.label} tone={badge.tone} />
        </View>
        <Icon name="chevron-right" size={20} color={shared.textMuted} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  thumb: { width: 64, height: 64, borderRadius: 12, backgroundColor: shared.border },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: spacing.xs },
});
