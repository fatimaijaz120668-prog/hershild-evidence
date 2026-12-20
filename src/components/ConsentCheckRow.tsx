import React from 'react';
import { StyleSheet, Text as RNText } from 'react-native';

import { Checkbox, CheckboxIndicator, CheckboxLabel } from './ui/checkbox';
import { rtl, spacing, touchTarget, typography } from '../theme/tokens';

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
  const labelStyle = [
    styles.label,
    isUrdu && styles.urduLabel,
    {
      writingDirection: rtl.writingDirection(language),
      textAlign: rtl.textAlign(language),
    },
  ];

  return (
    <Checkbox
      testID={testID}
      value={testID}
      isChecked={checked}
      onChange={onToggle}
      accessibilityLabel={label}
      className="flex-row items-center gap-2 py-1"
      style={styles.row}
    >
      <CheckboxIndicator
        className="h-6 w-6 items-center justify-center rounded border border-input"
        style={styles.indicator}
      >
        {checked ? (
          <RNText style={styles.checkMark} accessibilityElementsHidden>
            ✓
          </RNText>
        ) : null}
      </CheckboxIndicator>
      <CheckboxLabel className="flex-1 text-foreground" style={labelStyle}>
        {label}
      </CheckboxLabel>
    </Checkbox>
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
  indicator: {
    height: 24,
    width: 24,
  },
  checkMark: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  label: {
    flex: 1,
  },
  urduLabel: {
    fontFamily: typography.urduFontFamily,
    lineHeight: 32,
  },
});
