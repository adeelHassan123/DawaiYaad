import { StyleSheet, View } from 'react-native';

import { Button, Card, PlaceholderScreen, Text } from '@/components';
import { useAuthStore } from '@/stores/authStore';
import { shared, spacing } from '@/theme';

export default function WelcomeScreen() {
  return (
    <View style={styles.root}>
      <PlaceholderScreen
        title="Welcome"
        subtitle="Choose Patient, Caregiver or Pharmacy"
        back={false}
        links={[
          { label: 'Sign up', href: '/sign-up' },
          { label: 'Sign in', href: '/sign-in' },
        ]}
      />
      {__DEV__ ? <DevPreview /> : null}
    </View>
  );
}

function DevPreview() {
  const setPreviewRole = useAuthStore((s) => s.setPreviewRole);

  return (
    <View style={styles.dev}>
      <Card>
        <Text variant="label" color={shared.textSecondary}>
          Development only: browse screens without an account
        </Text>
        <Button label="Preview patient screens" size="sm" onPress={() => setPreviewRole('patient')} />
        <Button
          label="Preview pharmacy screens"
          size="sm"
          variant="secondary"
          onPress={() => setPreviewRole('pharmacy')}
        />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  dev: { position: 'absolute', left: spacing.lg, right: spacing.lg, bottom: spacing.xxxl },
});
