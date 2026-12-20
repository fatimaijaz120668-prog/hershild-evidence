import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Checkbox, Text } from 'react-native-paper';

import { colors, rtl, spacing, touchTarget, typography } from '../theme/tokens';

interface ConsentCheckRowProps {
  testID: string;
  checked: boolean;
  label: string;
  language: 'en' | 'ur';
  onToggle: () => void;
}

export function ConsentCheckRow({
  testID,
  checked,
  label,
  language,
  onToggle,
}: ConsentCheckRowProps) {
  const isUrdu = language === 'ur';

  return (
    <Pressable
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      onPress={onToggle}
      style={styles.row}
    >
      <View pointerEvents="none">
        <Checkbox status={checked ? 'checked' : 'unchecked'} />
      </View>
      <Text
        variant="bodyMedium"
        style={[
          styles.label,
          isUrdu && styles.urduLabel,
          {
            writingDirection: rtl.writingDirection(language),
            textAlign: rtl.textAlign(language),
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    ...touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  label: {
    flex: 1,
    color: colors.text,
  },
  urduLabel: {
    fontFamily: typography.urduFontFamily,
    lineHeight: 32,
  },
});
