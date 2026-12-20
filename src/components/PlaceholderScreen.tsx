import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { HelplineStrip } from './HelplineStrip';
import { colors, spacing } from '../theme/tokens';

interface PlaceholderScreenProps {
  title: string;
  description: string;
  step: string;
}

/**
 * Temporary route placeholder for screens built in later proposal steps.
 * Replaced screen-by-screen in the proposal build order.
 */
export function PlaceholderScreen({ title, description, step }: PlaceholderScreenProps) {
  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      accessibilityLabel={`${title} placeholder`}
    >
      <Text variant="headlineSmall" style={styles.title}>
        {title}
      </Text>
      <Text variant="bodyMedium" style={styles.body}>
        {description}
      </Text>
      <View style={styles.note}>
        <Text variant="labelMedium" style={styles.noteText}>
          {`Planned — ${step}`}
        </Text>
      </View>
      <View style={styles.helpline}>
        <HelplineStrip />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  title: {
    color: colors.text,
  },
  body: {
    color: colors.mutedText,
  },
  note: {
    marginTop: spacing.sm,
    padding: spacing.sm,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  noteText: {
    color: colors.warning,
  },
  helpline: {
    marginTop: spacing.md,
  },
});
