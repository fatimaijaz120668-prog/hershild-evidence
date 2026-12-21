import { useRouter } from 'expo-router';
import React from 'react';
import { ScrollView } from 'react-native';

import { ConsentCheckRow } from '../components/ConsentCheckRow';
import { HelplineStrip } from '../components/HelplineStrip';
import { Box } from '../components/ui/box';
import { Button, ButtonText } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { HStack } from '../components/ui/hstack';
import { Text } from '../components/ui/text';
import { VStack } from '../components/ui/vstack';
import { strings } from '../i18n/strings';
import { persistConsentToVault } from '../services/vaultService';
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
    void persistConsentToVault(record);
    router.replace('/home');
  };

  return (
    <ScrollView
      className="flex-1 bg-background"
      style={styles.screen}
      contentContainerStyle={styles.content}
      accessibilityLabel="Onboarding and consent"
    >
      <HStack className="items-center justify-between" space="sm">
        <Text
          testID="offline-badge"
          size="xs"
          bold
          className="shrink text-primary"
          style={isUrdu ? styles.urduBadge : undefined}
        >
          {t.offlineBadge}
        </Text>
        <Button
          testID="language-toggle"
          variant="ghost"
          size="sm"
          accessibilityLabel="Switch language"
          onPress={() => setLanguage(isUrdu ? 'en' : 'ur')}
          style={styles.languageButton}
        >
          <ButtonText style={!isUrdu ? styles.urduLabel : undefined}>
            {t.languageToggle}
          </ButtonText>
        </Button>
      </HStack>

      <Text
        testID="onboarding-title"
        size="3xl"
        bold
        className="text-foreground"
        style={isUrdu ? styles.urduTitle : undefined}
      >
        {t.title}
      </Text>
      <Text
        size="lg"
        className="text-muted-foreground"
        style={isUrdu ? styles.urduBody : undefined}
      >
        {t.tagline}
      </Text>

      <Card className="mt-2 gap-3 border-border bg-card p-4">
        <Text
          size="xl"
          bold
          className="text-foreground"
          style={isUrdu ? styles.urduHeading : undefined}
        >
          {t.consentHeading}
        </Text>
        <Text
          className="text-foreground"
          style={isUrdu ? styles.urduBody : undefined}
        >
          {t.consentIntro}
        </Text>

        <VStack className="mt-1" space="sm">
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
        </VStack>

        {error ? (
          <Text
            testID="consent-error"
            size="sm"
            className="text-destructive"
          >
            {error}
          </Text>
        ) : null}

        <Button
          testID="start-offline-button"
          isDisabled={!canStart}
          disabled={!canStart}
          accessibilityState={{ disabled: !canStart }}
          accessibilityLabel={t.startOffline}
          onPress={handleStart}
          style={styles.startButton}
        >
          <ButtonText style={isUrdu ? styles.urduButtonText : undefined}>
            {t.startOffline}
          </ButtonText>
        </Button>

        {consent ? (
          <Text testID="consent-saved" size="sm" className="text-success">
            {`Consent ${consent.version} saved offline`}
          </Text>
        ) : null}
      </Card>

      <Box className="mt-4">
        <HelplineStrip />
      </Box>
    </ScrollView>
  );
}

const styles = {
  screen: {
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.md,
    paddingBottom: spacing.xl,
    gap: spacing.sm,
  },
  languageButton: {
    minHeight: 48,
    minWidth: 48,
  },
  startButton: {
    minHeight: 48,
    marginTop: spacing.sm,
  },
  urduTitle: {
    fontFamily: typography.urduFontFamily,
    lineHeight: 44,
    writingDirection: rtl.writingDirection('ur'),
    textAlign: rtl.textAlign('ur'),
  },
  urduHeading: {
    fontFamily: typography.urduFontFamily,
    lineHeight: 36,
    writingDirection: rtl.writingDirection('ur'),
    textAlign: rtl.textAlign('ur'),
  },
  urduBody: {
    fontFamily: typography.urduFontFamily,
    lineHeight: 34,
    writingDirection: rtl.writingDirection('ur'),
    textAlign: rtl.textAlign('ur'),
  },
  urduBadge: {
    fontFamily: typography.urduFontFamily,
    lineHeight: 24,
    writingDirection: rtl.writingDirection('ur'),
    textAlign: rtl.textAlign('ur'),
  },
  urduLabel: {
    fontFamily: typography.urduFontFamily,
    lineHeight: 28,
  },
  urduButtonText: {
    fontFamily: typography.urduFontFamily,
    lineHeight: 32,
  },
};
