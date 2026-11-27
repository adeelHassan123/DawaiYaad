import { router, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { shared, spacing } from '@/theme';

import { AppHeader } from './AppHeader';
import { Button } from './Button';
import { Card } from './Card';
import { Screen } from './Screen';
import { Text } from './Text';

export interface PlaceholderLink {
  label: string;
  href: Href;
}

interface PlaceholderScreenProps {
  title: string;
  subtitle?: string;
  back?: boolean;
  links?: readonly PlaceholderLink[];
  inTabs?: boolean;
  footer?: ReactNode;
}

export function PlaceholderScreen({
  title,
  subtitle,
  back = true,
  links = [],
  inTabs = false,
  footer,
}: PlaceholderScreenProps) {
  return (
    <Screen
      header={<AppHeader title={title} subtitle={subtitle} back={back} />}
      edges={inTabs ? ['top'] : ['top', 'bottom']}
      footer={footer}
    >
      <Card>
        <Text variant="title">{title}</Text>
        <Text color={shared.textSecondary}>This screen is a placeholder.</Text>
      </Card>
      {links.length > 0 ? (
        <View style={styles.links}>
          {links.map((link) => (
            <Button
              key={link.label}
              label={link.label}
              variant="secondary"
              onPress={() => router.push(link.href)}
            />
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  links: { gap: spacing.sm },
});
