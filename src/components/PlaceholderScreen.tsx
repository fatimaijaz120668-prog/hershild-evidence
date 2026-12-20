import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { HelplineStrip } from './HelplineStrip';
import { Box } from './ui/box';
import { Text } from './ui/text';
import { VStack } from './ui/vstack';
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
      className="flex-1 bg-background"
      style={styles.screen}
      contentContainerStyle={styles.content}
      accessibilityLabel={`${title} placeholder`}
    >
      <VStack className="gap-2" space="sm">
        <Text size="2xl" bold className="text-foreground">
          {title}
        </Text>
        <Text className="text-muted-foreground">{description}</Text>
        <Box className="mt-2 rounded-lg border border-border bg-card p-2">
          <Text size="sm" bold className="text-warning">
            {`Planned — ${step}`}
          </Text>
        </Box>
      </VStack>
      <Box className="mt-4">
        <HelplineStrip />
      </Box>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.md,
    gap: spacing.sm,
  },
});
