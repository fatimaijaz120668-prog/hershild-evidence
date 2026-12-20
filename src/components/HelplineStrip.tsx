import React from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { Pressable } from './ui/pressable';
import { Text } from './ui/text';
import { VStack } from './ui/vstack';
import { HELPLINES } from '../constants/helplines';
import { colors, spacing, touchTarget } from '../theme/tokens';

export function HelplineStrip() {
  const handleCall = (dialNumber: string) => {
    void Linking.openURL(`tel:${dialNumber}`);
  };

  return (
    <VStack
      className="gap-2 border-t border-border pt-4"
      accessibilityLabel="Helpline numbers"
      style={styles.container}
    >
      <Text size="xs" bold className="uppercase text-muted-foreground" style={styles.heading}>
        Helplines
      </Text>
      <View style={styles.list}>
        {HELPLINES.map((helpline) => (
          <Pressable
            key={helpline.id}
            accessibilityRole="button"
            accessibilityLabel={`Call ${helpline.label} on ${helpline.display}`}
            onPress={() => handleCall(helpline.dialNumber)}
            className="justify-center rounded-lg border border-border bg-card px-2 py-1"
            style={styles.item}
          >
            <Text size="2xs" className="text-muted-foreground">
              {helpline.label}
            </Text>
            <Text size="sm" className="text-primary">
              {helpline.display}
            </Text>
          </Pressable>
        ))}
      </View>
    </VStack>
  );
}

const styles = StyleSheet.create({
  container: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
    gap: spacing.sm,
  },
  heading: {
    color: colors.mutedText,
  },
  list: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  item: {
    ...touchTarget,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    backgroundColor: colors.surface,
  },
});
