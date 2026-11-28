import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Vibration, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text, UrduText } from '@/components';
import { setAlarmScreenOpen } from '@/hooks/useAlarms';
import { useNow } from '@/hooks/useNow';
import { alarmActions, dayPartFor, spokenLines } from '@/i18n/strings';
import { clipFor, rawResourceUri } from '@/lib/alarmClips';
import { errorMessage } from '@/lib/errors';
import { formatClockTime } from '@/lib/format';
import { rescheduleAll, snooze, stopRinging, type AlarmPayload } from '@/services/alarms';
import { logDoses } from '@/services/doses';
import { rolePalettes, radii, shared, spacing } from '@/theme';

type Phase = 'ringing' | 'reason' | 'done';

const REASONS = ['Ran out', 'Feeling unwell', 'Doctor stopped it', 'Other'] as const;

const SAMPLE: AlarmPayload = {
  scheduledAt: new Date().toISOString(),
  slotKey: 'sample',
  dayPart: dayPartFor(new Date().getHours()),
  alarmIds: [],
  doses: [{ name: 'Panadol 500mg', amount: '1 tablet', timing: 'After meal', note: null }],
  dayInfo: 'Sample alarm',
  test: true,
};

function parsePayload(raw: string | undefined): AlarmPayload {
  if (!raw) return SAMPLE;
  try {
    return JSON.parse(raw) as AlarmPayload;
  } catch {
    return SAMPLE;
  }
}

// Only used when the screen is opened without a ringing notification (e.g. a preview); when a
// notification is ringing, its own looping sound is the alarm and this stays silent.
function useAlarmSound(enabled: boolean, clip: string | null) {
  const player = useRef<AudioPlayer | null>(null);

  useEffect(() => {
    if (!enabled) return;
    Vibration.vibrate([0, 700, 500], true);
    if (clip) {
      void setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: true,
        interruptionMode: 'doNotMix',
      }).catch(() => undefined);
      try {
        const p = createAudioPlayer({ uri: rawResourceUri(clip) });
        p.loop = true;
        p.play();
        player.current = p;
      } catch {
        player.current = null;
      }
    }
    return () => {
      Vibration.cancel();
      player.current?.remove();
      player.current = null;
    };
  }, [enabled, clip]);

  return () => {
    Vibration.cancel();
    player.current?.pause();
  };
}

function ActionButton({ en, ur, onPress, disabled }: { en: string; ur: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={en}
      style={({ pressed }) => [styles.action, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <Text variant="heading" color={rolePalettes.patient.accent}>
        {en}
      </Text>
      <UrduText size={17} color={rolePalettes.patient.accent} style={styles.actionUrdu}>
        {ur}
      </UrduText>
    </Pressable>
  );
}

export default function AlarmScreen() {
  const params = useLocalSearchParams<{ payload?: string; notificationId?: string; mode?: string }>();
  return (
    <AlarmScreenBody
      key={`${params.notificationId ?? 'preview'}:${params.mode ?? 'ring'}`}
      rawPayload={params.payload}
      notificationId={params.notificationId}
      mode={params.mode}
    />
  );
}

function AlarmScreenBody({
  rawPayload,
  notificationId,
  mode,
}: {
  rawPayload?: string;
  notificationId?: string;
  mode?: string;
}) {
  const [payload] = useState(() => parsePayload(rawPayload));
  const [phase, setPhase] = useState<Phase>(mode === 'turnoff' ? 'reason' : 'ringing');
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const now = useNow(1000);
  const clip = clipFor(payload.dayPart);

  useEffect(() => {
    setAlarmScreenOpen(true);
    return () => setAlarmScreenOpen(false);
  }, []);

  // Once the alarm screen is open, silence the notification channel sound whenever we can play
  // the Urdu clip directly (so it never doubles up and still plays even in Silent mode), or
  // when the user chose "Turn off" from the notification.
  useEffect(() => {
    if (notificationId && (clip || mode === 'turnoff')) {
      void stopRinging(notificationId);
    }
  }, [notificationId, clip, mode]);

  const stopSound = useAlarmSound(phase === 'ringing', clip || !notificationId ? clip : null);
  const line = spokenLines[payload.dayPart];

  const finish = async (message: string) => {
    stopSound();
    await stopRinging(notificationId);
    setConfirmation(message);
    setPhase('done');
    void rescheduleAll().catch(() => undefined);
  };

  const run = async (action: () => Promise<string>) => {
    setBusy(true);
    try {
      await finish(await action());
    } catch (error) {
      Alert.alert('Could not save', errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const taken = () =>
    run(async () => {
      if (!payload.test) await logDoses(payload.alarmIds, payload.scheduledAt, 'taken');
      return 'Great. Marked as taken.';
    });

  const later = () =>
    run(async () => {
      const at = await snooze(payload);
      return `We will remind you again at ${formatClockTime(at.toISOString())}.`;
    });

  const skip = (reason: string) =>
    run(async () => {
      if (!payload.test) await logDoses(payload.alarmIds, payload.scheduledAt, 'skipped', reason);
      return 'Alarm turned off. This dose is marked as skipped.';
    });

  // Choosing "Turn off" is an action too: stop the ringing before asking why.
  const turnOff = () => {
    stopSound();
    void stopRinging(notificationId);
    setPhase('reason');
  };

  const goHome = () => router.replace('/home');
  const time = new Date(now).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.top}>
          <Text variant="label" color="rgba(255,255,255,0.85)">
            {payload.dayInfo}
          </Text>
          <Text variant="display" color={shared.white} style={styles.time} accessibilityRole="header">
            {time}
          </Text>
          <UrduText size={21} color={shared.white} style={styles.urdu}>
            {line.ur}
          </UrduText>
        </View>

        <View style={styles.card}>
          {payload.doses.map((dose, index) => (
            <View key={`${dose.name}-${index}`} style={[styles.dose, index > 0 && styles.doseDivider]}>
              <Text variant="heading">{dose.name}</Text>
              <Text color={shared.textSecondary}>
                {dose.amount} · {dose.timing}
                {dose.note ? ` · ${dose.note}` : ''}
              </Text>
            </View>
          ))}
        </View>

        {phase === 'ringing' ? (
          <View style={styles.actions}>
            <ActionButton en={alarmActions.taken.en} ur={alarmActions.taken.ur} onPress={() => void taken()} disabled={busy} />
            <ActionButton en={alarmActions.snooze.en} ur={alarmActions.snooze.ur} onPress={() => void later()} disabled={busy} />
            <ActionButton en={alarmActions.turnOff.en} ur={alarmActions.turnOff.ur} onPress={turnOff} disabled={busy} />
          </View>
        ) : null}

        {phase === 'reason' ? (
          <View style={styles.actions}>
            <Text variant="heading" color={shared.white} align="center">
              Why are you skipping this dose?
            </Text>
            <View style={styles.reasons}>
              {REASONS.map((reason) => (
                <Pressable
                  key={reason}
                  onPress={() => void skip(reason)}
                  disabled={busy}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.reason, pressed && styles.pressed]}
                >
                  <Text variant="bodyStrong" color={rolePalettes.patient.accent}>
                    {reason}
                  </Text>
                </Pressable>
              ))}
            </View>
            {mode !== 'turnoff' ? (
              <Pressable onPress={() => setPhase('ringing')} accessibilityRole="button" style={styles.link}>
                <Text variant="bodyStrong" color={shared.white}>
                  Go back
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {phase === 'done' ? (
          <View style={styles.actions}>
            <Text variant="heading" color={shared.white} align="center">
              {confirmation}
            </Text>
            <ActionButton en="Back to home" ur="ہوم پر جائیں" onPress={goHome} />
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: rolePalettes.patient.accent },
  content: { flexGrow: 1, padding: spacing.xl, gap: spacing.xl, justifyContent: 'space-between' },
  top: { alignItems: 'center', gap: spacing.sm, paddingTop: spacing.xl },
  time: { fontSize: 72, lineHeight: 80 },
  urdu: { textAlign: 'center' },
  card: { backgroundColor: shared.surface, borderRadius: radii.card, padding: spacing.lg },
  dose: { gap: 2, paddingVertical: spacing.sm },
  doseDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: shared.border },
  actions: { gap: spacing.md },
  action: {
    backgroundColor: shared.surface,
    borderRadius: radii.button,
    minHeight: 72,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionUrdu: { textAlign: 'center' },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.6 },
  reasons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'center' },
  reason: {
    backgroundColor: shared.surface,
    borderRadius: 999,
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    justifyContent: 'center',
  },
  link: { alignItems: 'center', minHeight: 44, justifyContent: 'center' },
});
