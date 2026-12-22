import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet } from 'react-native';

import { Box } from '../components/ui/box';
import { Button, ButtonText } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { HStack } from '../components/ui/hstack';
import { Pressable } from '../components/ui/pressable';
import { Text } from '../components/ui/text';
import { VStack } from '../components/ui/vstack';
import { SAFETY_CARDS, type SafetyRole } from '../constants/safetyCards';
import { strings } from '../i18n/strings';
import type { ArtifactDraft } from '../schemas/intake';
import {
  deleteAllUserData,
  deleteArtifactCompletely,
  deleteCaseCompletely,
} from '../services/deletionService';
import { getVaultStore } from '../services/vaultService';
import type { VaultAuditEntry } from '../services/vaultStore';
import { useCaseStore } from '../store/caseStore';
import { useConsentStore } from '../store/consentStore';
import { useIntakeStore } from '../store/intakeStore';
import { colors, spacing } from '../theme/tokens';

export function roleLabel(role: SafetyRole, t: (typeof strings)['en']): string {
  switch (role) {
    case 'emergency':
      return t.safetyRoleEmergency;
    case 'counselling':
      return t.safetyRoleCounselling;
    case 'reporting':
      return t.safetyRoleReporting;
    default:
      return role;
  }
}

export function PrivacyScreen() {
  const router = useRouter();
  const language = useConsentStore((state) => state.language);
  const t = strings[language];
  const isUrdu = language === 'ur';
  const items = useIntakeStore((state) => state.items);
  const duplicateLinks = useIntakeStore((state) => state.duplicateLinks);
  const caseRecord = useCaseStore((state) => state.caseRecord);

  const [audit, setAudit] = useState<VaultAuditEntry[]>([]);
  const [vaultAvailable, setVaultAvailable] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refreshAudit = useCallback(async () => {
    try {
      const vault = await getVaultStore();
      if (!vault) {
        setVaultAvailable(false);
        setAudit([]);
        return;
      }
      setVaultAvailable(true);
      setAudit(await vault.listAudit());
    } catch {
      setVaultAvailable(false);
      setAudit([]);
    }
  }, []);

  useEffect(() => {
    void refreshAudit();
  }, [refreshAudit]);

  const confirmDeleteItem = (item: ArtifactDraft) => {
    Alert.alert(
      t.privacyDeleteItemConfirmTitle,
      t.privacyDeleteItemConfirmBody.replace('{name}', item.fileName),
      [
        { text: t.cancel, style: 'cancel' },
        {
          text: t.privacyDeleteConfirmButton,
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setBusy(true);
              await deleteArtifactCompletely(item.id);
              setNotice(t.privacyDeleteNotice);
              await refreshAudit();
              setBusy(false);
            })();
          },
        },
      ],
    );
  };

  const confirmDeleteCase = () => {
    Alert.alert(
      t.privacyDeleteCaseConfirmTitle,
      t.privacyDeleteCaseConfirmBody.replace('{name}', caseRecord.name),
      [
        { text: t.cancel, style: 'cancel' },
        {
          text: t.privacyDeleteConfirmButton,
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setBusy(true);
              await deleteCaseCompletely();
              setNotice(t.privacyCaseDeletedNotice);
              await refreshAudit();
              setBusy(false);
            })();
          },
        },
      ],
    );
  };

  const confirmDeleteAll = () => {
    Alert.alert(t.privacyDeleteAllConfirmTitle, t.privacyDeleteAllConfirmBody, [
      { text: t.cancel, style: 'cancel' },
      {
        text: t.privacyDeleteAllButton,
        style: 'destructive',
        onPress: () => {
          void (async () => {
            setBusy(true);
            setNotice(t.privacyAllDeletedNotice);
            await deleteAllUserData();
            setBusy(false);
            router.replace('/');
          })();
        },
      },
    ]);
  };

  return (
    <ScrollView
      className="flex-1 bg-background"
      style={styles.screen}
      contentContainerStyle={styles.content}
      accessibilityLabel={t.privacyTitle}
      testID="privacy-screen"
    >
      <HStack className="items-center justify-between gap-2">
        <Text
          testID="privacy-title"
          size="2xl"
          bold
          className="text-foreground"
          style={isUrdu ? styles.urduTitle : undefined}
        >
          {t.privacyTitle}
        </Text>
        <Button
          testID="privacy-back-home"
          variant="ghost"
          size="sm"
          accessibilityLabel={t.privacyBackHome}
          onPress={() => router.replace('/home')}
          style={styles.smallButton}
        >
          <ButtonText>{t.privacyBackHome}</ButtonText>
        </Button>
      </HStack>

      <Text className="text-muted-foreground" style={isUrdu ? styles.urduBody : undefined}>
        {t.privacyIntro}
      </Text>
      {!vaultAvailable ? (
        <Text testID="privacy-session-note" size="xs" className="text-warning">
          {t.privacyVaultSessionNote}
        </Text>
      ) : null}
      {notice ? (
        <Text testID="privacy-notice" size="sm" className="text-success" accessibilityLiveRegion="polite">
          {notice}
        </Text>
      ) : null}

      <Card testID="safety-cards" className="gap-3 border-border bg-card p-3">
        <Text bold className="text-foreground" style={isUrdu ? styles.urduHeading : undefined}>
          {t.privacySafetyHeading}
        </Text>
        <Text size="xs" className="text-muted-foreground" style={isUrdu ? styles.urduBody : undefined}>
          {t.safetyIntro}
        </Text>
        <VStack space="sm" className="gap-2">
          {SAFETY_CARDS.map((card) => (
            <Pressable
              key={card.id}
              testID={`safety-card-${card.id}`}
              accessibilityRole="button"
              accessibilityLabel={`${t.safetyHelplineLabels[card.helplineId] ?? card.helplineId} ${card.number}`}
              onPress={() => {
                void Linking.openURL(`tel:${card.dialNumber}`);
              }}
              className="justify-center gap-1 rounded-lg border border-border p-3"
              style={styles.card}
            >
              <HStack className="items-center justify-between gap-2">
                <Text bold size="sm" className="text-foreground">
                  {t.safetyHelplineLabels[card.helplineId] ?? card.helplineId}
                </Text>
                <Text bold size="sm" className="text-primary">
                  {card.number}
                </Text>
              </HStack>
              <Text testID={`safety-card-role-${card.id}`} size="xs" className="text-muted-foreground">
                {roleLabel(card.role, t)}
              </Text>
            </Pressable>
          ))}
        </VStack>
        <Text testID="safety-disclaimer" size="xs" className="text-warning">
          {t.safetyDisclaimer}
        </Text>
      </Card>

      <Card testID="privacy-delete" className="gap-3 border-border bg-card p-3">
        <Text bold className="text-foreground" style={isUrdu ? styles.urduHeading : undefined}>
          {t.privacyDeleteHeading}
        </Text>
        {items.length === 0 ? (
          <Text size="xs" className="text-muted-foreground">
            {t.addEvidenceEmpty}
          </Text>
        ) : (
          <VStack space="sm" className="gap-2">
            {items.map((item) => (
              <Box
                key={item.id}
                testID={`privacy-delete-item-${item.id}`}
                className="gap-2 rounded-lg border border-border p-2"
              >
                <Text bold size="sm" className="text-foreground">
                  {item.fileName}
                </Text>
                <Button
                  testID={`privacy-delete-item-button-${item.id}`}
                  variant="outline"
                  size="sm"
                  isDisabled={busy}
                  disabled={busy}
                  accessibilityLabel={`${t.privacyDeleteItem} ${item.fileName}`}
                  onPress={() => confirmDeleteItem(item)}
                  style={styles.action}
                >
                  <ButtonText>{t.privacyDeleteItem}</ButtonText>
                </Button>
              </Box>
            ))}
          </VStack>
        )}
        <Button
          testID="privacy-delete-case"
          variant="outline"
          isDisabled={busy}
          disabled={busy}
          accessibilityLabel={t.privacyDeleteCase}
          onPress={confirmDeleteCase}
          style={styles.action}
        >
          <ButtonText>{t.privacyDeleteCase}</ButtonText>
        </Button>
        <Button
          testID="privacy-delete-all"
          variant="outline"
          isDisabled={busy}
          disabled={busy}
          accessibilityLabel={t.privacyDeleteAll}
          onPress={confirmDeleteAll}
          style={styles.action}
        >
          <ButtonText>{t.privacyDeleteAll}</ButtonText>
        </Button>
      </Card>

      <Card testID="privacy-duplicates" className="gap-2 border-border bg-card p-3">
        <Text bold className="text-foreground" style={isUrdu ? styles.urduHeading : undefined}>
          {t.privacyDuplicateHeading}
        </Text>
        {duplicateLinks.length === 0 ? (
          <Text testID="privacy-duplicates-none" size="xs" className="text-muted-foreground">
            {t.privacyDuplicateNone}
          </Text>
        ) : (
          <VStack space="xs" className="gap-1">
            {duplicateLinks.map((link) => {
              const source = items.find((item) => item.id === link.artifactId);
              return (
                <Text
                  key={link.id}
                  testID={`privacy-duplicate-${link.id}`}
                  size="xs"
                  className="text-warning"
                >
                  {`${link.fileName} → ${source?.fileName ?? link.artifactId}`}
                </Text>
              );
            })}
          </VStack>
        )}
      </Card>

      <Card testID="privacy-audit" className="gap-2 border-border bg-card p-3">
        <Text bold className="text-foreground" style={isUrdu ? styles.urduHeading : undefined}>
          {t.privacyAuditHeading}
        </Text>
        {!vaultAvailable ? (
          <Text testID="privacy-audit-session-note" size="xs" className="text-warning">
            {t.privacyAuditSessionNote}
          </Text>
        ) : audit.length === 0 ? (
          <Text testID="privacy-audit-empty" size="xs" className="text-muted-foreground">
            {t.privacyAuditEmpty}
          </Text>
        ) : (
          <VStack space="xs" className="gap-1">
            {audit.map((entry) => (
              <Text
                key={entry.id}
                testID={`privacy-audit-entry-${entry.id}`}
                size="xs"
                className="text-foreground"
              >
                {`${entry.at} • ${t.privacyAuditActions[entry.action] ?? entry.action}`}
              </Text>
            ))}
          </VStack>
        )}
      </Card>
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
  smallButton: {
    minHeight: 48,
    minWidth: 48,
  },
  action: {
    minHeight: 48,
  },
  card: {
    minHeight: 48,
  },
  urduTitle: {
    writingDirection: 'rtl',
    textAlign: 'right',
    lineHeight: 42,
  },
  urduHeading: {
    writingDirection: 'rtl',
    textAlign: 'right',
    lineHeight: 34,
  },
  urduBody: {
    writingDirection: 'rtl',
    textAlign: 'right',
    lineHeight: 32,
  },
});
