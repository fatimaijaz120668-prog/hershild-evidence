import { useRouter } from 'expo-router';
import React from 'react';
import { Alert, ScrollView, StyleSheet } from 'react-native';

import { HelplineStrip } from '../components/HelplineStrip';
import { Box } from '../components/ui/box';
import { Button, ButtonText } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { HStack } from '../components/ui/hstack';
import { Text } from '../components/ui/text';
import { VStack } from '../components/ui/vstack';
import { strings } from '../i18n/strings';
import { MAX_INTAKE_FILES, type IntakeSourceType } from '../schemas/intake';
import { formatBytes } from '../services/intakeGuards';
import { formatParserInsight } from '../services/parserInsight';
import { seedDemoData } from '../services/demoSeed';
import { shortFingerprint } from '../services/sha256';
import { useConsentStore } from '../store/consentStore';
import { useIntakeStore } from '../store/intakeStore';
import { colors, spacing } from '../theme/tokens';

export function HomeScreen() {
  const router = useRouter();
  const language = useConsentStore((state) => state.language);
  const items = useIntakeStore((state) => state.items);
  const duplicateLinks = useIntakeStore((state) => state.duplicateLinks);
  const t = strings[language];
  const isUrdu = language === 'ur';

  const sourceLabel = (sourceType: IntakeSourceType): string => {
    switch (sourceType) {
      case 'screenshot_photo':
        return t.pathScreenshotPhoto;
      case 'chat_export':
        return t.pathChatExport;
      case 'document':
        return t.pathDocument;
      default:
        return sourceType;
    }
  };

  return (
    <ScrollView
      className="flex-1 bg-background"
      style={styles.screen}
      contentContainerStyle={styles.content}
      accessibilityLabel="Home"
    >
      <HStack className="items-center justify-between" space="sm">
        <Text
          testID="home-title"
          size="2xl"
          bold
          className="text-foreground"
          style={isUrdu ? styles.urduTitle : undefined}
        >
          {t.homeTitle}
        </Text>
        <Text testID="home-offline-badge" size="xs" bold className="text-primary">
          {t.offlineBadge}
        </Text>
      </HStack>

      <Text
        className="text-muted-foreground"
        style={isUrdu ? styles.urduBody : undefined}
      >
        {t.homeSubtitle}
      </Text>

      <Card testID="home-vault-card" className="gap-3 border-border bg-card p-4">
        <Text testID="home-evidence-count" bold className="text-foreground">
          {`${t.homeSavedCountPrefix}: ${items.length} / ${MAX_INTAKE_FILES}`}
        </Text>
        {items.length === 0 ? (
          <Text testID="home-empty-hint" className="text-muted-foreground">
            {t.homeEmptyHint}
          </Text>
        ) : (
          <VStack space="sm" className="gap-2">
            {items.map((item) => (
              <Box
                key={item.id}
                testID={`home-item-${item.id}`}
                className="rounded-lg border border-border p-2"
              >
                <Text bold className="text-foreground">
                  {item.fileName}
                </Text>
                <Text size="xs" className="text-muted-foreground">
                  {`${sourceLabel(item.sourceType)} • ${formatBytes(item.sizeBytes)}`}
                </Text>
                <Text
                  testID={`home-fingerprint-${item.id}`}
                  size="xs"
                  className="text-muted-foreground"
                >
                  {`${t.fingerprintPrefix}: ${shortFingerprint(item.sha256)}…`}
                </Text>
                {formatParserInsight(item.parserSummary, t) ? (
                  <Text
                    testID={`home-insight-${item.id}`}
                    size="xs"
                    className="text-primary"
                  >
                    {formatParserInsight(item.parserSummary, t)}
                  </Text>
                ) : null}
                {duplicateLinks
                  .filter((link) => link.artifactId === item.id)
                  .map((link) => (
                    <Text
                      key={link.id}
                      testID={`home-duplicate-${item.id}-${link.id}`}
                      size="xs"
                      className="text-warning"
                    >
                      {t.privacyDuplicateLine.replace('{name}', link.fileName)}
                    </Text>
                  ))}
              </Box>
            ))}
          </VStack>
        )}
        <Button
          testID="home-add-evidence"
          accessibilityLabel={t.homeAddEvidence}
          onPress={() => router.push('/add-evidence')}
          style={styles.cta}
        >
          <ButtonText>{t.homeAddEvidence}</ButtonText>
        </Button>
        <Button
          testID="home-open-timeline"
          variant="outline"
          accessibilityLabel={t.homeOpenTimeline}
          onPress={() => router.push('/timeline')}
          style={styles.cta}
        >
          <ButtonText>{t.homeOpenTimeline}</ButtonText>
        </Button>
        <Button
          testID="home-open-case"
          variant="outline"
          accessibilityLabel={t.homeOpenCase}
          onPress={() => router.push('/case')}
          style={styles.cta}
        >
          <ButtonText>{t.homeOpenCase}</ButtonText>
        </Button>
        <Button
          testID="home-open-export"
          variant="outline"
          accessibilityLabel={t.homeOpenExport}
          onPress={() => router.push('/export')}
          style={styles.cta}
        >
          <ButtonText>{t.homeOpenExport}</ButtonText>
        </Button>
        <Button
          testID="home-open-privacy"
          variant="outline"
          accessibilityLabel={t.homeOpenPrivacy}
          onPress={() => router.push('/privacy')}
          style={styles.cta}
        >
          <ButtonText>{t.homeOpenPrivacy}</ButtonText>
        </Button>
        <Button
          testID="home-load-demo"
          variant="ghost"
          accessibilityLabel={t.homeLoadDemo}
          onPress={() => {
            Alert.alert(t.homeDemoConfirmTitle, t.homeDemoConfirmBody, [
              { text: t.cancel, style: 'cancel' },
              {
                text: t.homeLoadDemo,
                onPress: () => {
                  void (async () => {
                    await seedDemoData();
                    Alert.alert(t.homeDemoDoneTitle, t.homeDemoDoneBody);
                  })();
                },
              },
            ]);
          }}
          style={styles.cta}
        >
          <ButtonText>{t.homeLoadDemo}</ButtonText>
        </Button>
      </Card>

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
    paddingBottom: spacing.xl,
    gap: spacing.sm,
  },
  cta: {
    minHeight: 48,
  },
  urduTitle: {
    writingDirection: 'rtl',
    textAlign: 'right',
    lineHeight: 42,
  },
  urduBody: {
    writingDirection: 'rtl',
    textAlign: 'right',
    lineHeight: 32,
  },
});
