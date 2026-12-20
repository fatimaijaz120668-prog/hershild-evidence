import React from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { HELPLINES } from '../constants/helplines';
import { colors, spacing, touchTarget } from '../theme/tokens';

export function HelplineStrip() {
  const handleCall = (dialNumber: string) => {
    void Linking.openURL(`tel:${dialNumber}`);
  };

  return (
    <View style={styles.container} accessibilityLabel="Helpline numbers">
      <Text variant="labelLarge" style={styles.heading}>
        Helplines
      </Text>
      <View style={styles.list}>
        {HELPLINES.map((helpline) => (
          <Pressable
            key={helpline.id}
            accessibilityRole="button"
            accessibilityLabel={`Call ${helpline.label} on ${helpline.display}`}
            onPress={() => handleCall(helpline.dialNumber)}
            style={styles.item}
          >
            <Text variant="labelMedium" style={styles.label}>
              {helpline.label}
            </Text>
            <Text variant="bodyMedium" style={styles.number}>
              {helpline.display}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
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
  label: {
    color: colors.mutedText,
  },
  number: {
    color: colors.primary,
  },
});
