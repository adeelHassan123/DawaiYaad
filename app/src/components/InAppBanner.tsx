import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useBannerStore, type BannerTone } from '@/stores/bannerStore';
import { radii, shared, spacing } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

const TONES: Record<BannerTone, { bg: string; fg: string; icon: IconName }> = {
  success: { bg: shared.successBg, fg: shared.successText, icon: 'check-circle' },
  info: { bg: '#E3EDF5', fg: '#1F5A85', icon: 'bell' },
  danger: { bg: shared.dangerBg, fg: shared.danger, icon: 'alert-circle' },
};

export function InAppBanner() {
  const banner = useBannerStore((s) => s.banner);
  const dismiss = useBannerStore((s) => s.dismiss);
  const insets = useSafeAreaInsets();
  if (!banner) return null;
  const tone = TONES[banner.tone];

  return (
    <View style={[styles.wrap, { top: insets.top + spacing.sm }]} pointerEvents="box-none">
      <Pressable
        onPress={dismiss}
        accessibilityRole="alert"
        accessibilityLabel={`${banner.title}. ${banner.body ?? ''} Tap to dismiss.`}
        style={[styles.banner, { backgroundColor: tone.bg }]}
      >
        <Icon name={tone.icon} size={20} color={tone.fg} />
        <View style={styles.text}>
          <Text variant="bodyStrong" color={tone.fg}>
            {banner.title}
          </Text>
          {banner.body ? (
            <Text variant="caption" color={tone.fg}>
              {banner.body}
            </Text>
          ) : null}
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: spacing.lg, right: spacing.lg, zIndex: 100 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.card,
    minHeight: 52,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  text: { flex: 1 },
});
