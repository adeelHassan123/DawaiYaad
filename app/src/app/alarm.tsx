import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Text, UrduText } from '@/components';
import { alarmActions, dayPartFor, spokenLines } from '@/i18n/strings';
import { rolePalettes, shared, spacing } from '@/theme';

export default function AlarmScreen() {
  const now = new Date();
  const line = spokenLines[dayPartFor(now.getHours())];
  const time = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const close = () => (router.canGoBack() ? router.back() : router.replace('/home'));

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: rolePalettes.patient.accent }]}>
      <View style={styles.top}>
        <Text variant="label" color={shared.white}>
          Alarm (placeholder)
        </Text>
        <Text variant="display" color={shared.white} style={styles.time}>
          {time}
        </Text>
        <UrduText size={20} color={shared.white} style={styles.urdu}>
          {line.ur}
        </UrduText>
      </View>
      <View style={styles.actions}>
        <Button label={`${alarmActions.taken.en} · ${alarmActions.taken.ur}`} variant="secondary" onPress={close} />
        <Button label={`${alarmActions.snooze.en} · ${alarmActions.snooze.ur}`} variant="secondary" onPress={close} />
        <Button label={`${alarmActions.turnOff.en} · ${alarmActions.turnOff.ur}`} variant="secondary" onPress={close} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, padding: spacing.xl, justifyContent: 'space-between' },
  top: { alignItems: 'center', paddingTop: spacing.xxxl, gap: spacing.md },
  time: { fontSize: 64, lineHeight: 72 },
  urdu: { textAlign: 'center' },
  actions: { gap: spacing.md },
});
