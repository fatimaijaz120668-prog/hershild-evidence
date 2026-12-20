import { useRouter } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Surface, Text } from 'react-native-paper';

import { ConsentCheckRow } from '../components/ConsentCheckRow';
import { HelplineStrip } from '../components/HelplineStrip';
import { strings } from '../i18n/strings';
import { canStartConsent, useConsentStore } from '../store/consentStore';
import { colors, rtl, spacing, typography } from '../theme/tokens';

export function OnboardingScreen() {
  const router = useRouter();
  const language = useConsentStore((state) => state.language);
  const notLegalAdvice = useConsentStore((state) => state.notLegalAdvice);
  const notPolice = useConsentStore((state) => state.notPolice);
  const consent = useConsentStore((state) => state.consent);
  const setLanguage = useConsentStore((state) => state.setLanguage);
  const setNotLegalAdvice = useConsentStore((state) => state.setNotLegalAdvice);
  const setNotPolice = useConsentStore((state) => state.setNotPolice);
  const acceptConsent = useConsentStore((state) => state.acceptConsent);

  const [error, setError] = React.useState<string | null>(null);
  const t = strings[language];
  const isUrdu = language === 'ur';
  const canStart = canStartConsent({ notLegalAdvice, notPolice });

  const handleStart = () => {
    const record = acceptConsent();
    if (!record) {
      setError(t.errorSave);
      return;
    }
    setError(null);
    router.replace('/home');
  };

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      accessibilityLabel="Onboarding and consent"
    >
      <View style={styles.headerRow}>
        <Text
          variant="labelMedium"
          style={[styles.badge, isUrdu && styles.urdu, isUrdu && styles.rtlText]}
          testID="offline-badge"
        >
          {t.offlineBadge}
        </Text>
        <Button
          mode="text"
          testID="language-toggle"
          accessibilityLabel="Switch language"
          onPress={() => setLanguage(isUrdu ? 'en' : 'ur')}
          labelStyle={isUrdu ? styles.urdu : undefined}
          style={styles.languageButton}
        >
          {t.languageToggle}
        </Button>
      </View>

      <Text
        variant="headlineMedium"
        style={[styles.title, isUrdu && styles.urdu, isUrdu && styles.rtlText]}
        testID="onboarding-title"
      >
        {t.title}
      </Text>
      <Text
        variant="bodyLarge"
        style={[styles.tagline, isUrdu && styles.urdu, isUrdu && styles.rtlText]}
      >
        {t.tagline}
      </Text>

      <Surface style={styles.card} elevation={1}>
        <Text
          variant="titleLarge"
          style={[styles.cardHeading, isUrdu && styles.urdu, isUrdu && styles.rtlText]}
        >
          {t.consentHeading}
        </Text>
        <Text
          variant="bodyMedium"
          style={[styles.body, isUrdu && styles.urdu, isUrdu && styles.rtlText]}
        >
          {t.consentIntro}
        </Text>

        <View style={styles.checks}>
          <ConsentCheckRow
            testID="ack-not-legal-advice"
            checked={notLegalAdvice}
            label={t.notLegalAdvice}
            language={language}
            onToggle={() => {
              setNotLegalAdvice(!notLegalAdvice);
              setError(null);
            }}
          />
          <ConsentCheckRow
            testID="ack-not-police"
            checked={notPolice}
            label={t.notPolice}
            language={language}
            onToggle={() => {
              setNotPolice(!notPolice);
              setError(null);
            }}
          />
        </View>

        {error ? (
          <Text
            variant="bodySmall"
            testID="consent-error"
            style={styles.error}
          >
            {error}
          </Text>
        ) : null}

        <Button
          mode="contained"
          testID="start-offline-button"
          disabled={!canStart}
          accessibilityState={{ disabled: !canStart }}
          accessibilityLabel={t.startOffline}
          onPress={handleStart}
          style={styles.startButton}
          labelStyle={isUrdu ? styles.urdu : undefined}
        >
          {t.startOffline}
        </Button>

        {consent ? (
          <Text variant="bodySmall" testID="consent-saved" style={styles.saved}>
            {`Consent ${consent.version} saved offline`}
          </Text>
        ) : null}
      </Surface>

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
    paddingBottom: spacing.xl,
    gap: spacing.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badge: {
    color: colors.primary,
    flexShrink: 1,
  },
  languageButton: {
    minHeight: 48,
    minWidth: 48,
    justifyContent: 'center',
  },
  title: {
    color: colors.text,
    fontWeight: '700',
  },
  tagline: {
    color: colors.mutedText,
  },
  card: {
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  cardHeading: {
    color: colors.text,
  },
  body: {
    color: colors.text,
  },
  checks: {
    marginTop: spacing.xs,
  },
  error: {
    color: colors.error,
  },
  startButton: {
    marginTop: spacing.sm,
    minHeight: 48,
    justifyContent: 'center',
  },
  saved: {
    color: colors.success,
  },
  helpline: {
    marginTop: spacing.md,
  },
  urdu: {
    fontFamily: typography.urduFontFamily,
    lineHeight: 34,
  },
  rtlText: {
    writingDirection: rtl.writingDirection('ur'),
    textAlign: rtl.textAlign('ur'),
  },
});
