import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { HelplineStrip } from '../components/HelplineStrip';
import { Box } from '../components/ui/box';
import { Button, ButtonText } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { HStack } from '../components/ui/hstack';
import { Text } from '../components/ui/text';
import { VStack } from '../components/ui/vstack';
import { strings } from '../i18n/strings';
import { STATEMENT_MAX_CHARS } from '../schemas/case';
import type { TimelineEvent } from '../schemas/timeline';
import {
  createComplaintBundle,
  shareBundleFile,
  type ExportBundleMeta,
} from '../services/exportService';
import { formatBytes } from '../services/intakeGuards';
import {
  evaluateSizeGuard,
  isEvidenceContentTier,
} from '../services/sizeGuard';
import { SessionTimelineStore } from '../services/sessionTimelineStore';
import { getTimelineStore } from '../services/timelineService';
import { getVaultStore } from '../services/vaultService';
import { useCaseStore } from '../store/caseStore';
import { loadCaseIntoStore } from '../services/caseService';
import { useConsentStore } from '../store/consentStore';
import { useIntakeStore } from '../store/intakeStore';
import { colors, spacing } from '../theme/tokens';

export function ExportScreen() {
  const router = useRouter();
  const language = useConsentStore((state) => state.language);
  const t = strings[language];
  const isUrdu = language === 'ur';
  const caseRecord = useCaseStore((state) => state.caseRecord);
  const items = useIntakeStore((state) => state.items);

  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [vaultAvailable, setVaultAvailable] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [meta, setMeta] = useState<ExportBundleMeta | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const loadedCase = await loadCaseIntoStore();
      if (!cancelled) {
        setVaultAvailable(loadedCase.vaultAvailable);
      }
      try {
        const timelineStore = await getTimelineStore();
        if (timelineStore) {
          const loadedEvents = await timelineStore.listEvents();
          if (!cancelled) setEvents(loadedEvents);
          return;
        }
      } catch {
        // Fall through to the session timeline.
      }
      if (!cancelled) {
        setVaultAvailable(false);
        const sessionStore = new SessionTimelineStore(useIntakeStore.getState().items);
        setEvents(await sessionStore.listEvents());
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const contentItems = items.filter((item) =>
    isEvidenceContentTier(item.privacyTier ?? 'T1'),
  );
  const guard = evaluateSizeGuard(
    contentItems.map((item) => ({
      id: item.id,
      fileName: item.fileName,
      sourceType: item.sourceType,
      sizeBytes: item.sizeBytes,
      quality: item.quality ?? null,
      importedAt: item.importedAt,
      privacyTier: item.privacyTier ?? 'T1',
    })),
    { selectedIds, documentCount: 4 },
  );
  const keptIds = new Set(guard.includedIds);

  const toggleKeep = (id: string) => {
    const next = new Set(guard.includedIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedIds(Array.from(next));
    setMeta(null);
    setNotice(null);
  };

  const handleGenerate = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const created = await createComplaintBundle({
        caseRecord: useCaseStore.getState().caseRecord,
        events,
        items: useIntakeStore.getState().items,
        language,
        selectedIds,
        deps: {
          appendAudit: async () => {
            const vault = await getVaultStore();
            await vault?.appendAudit({ action: 'exported', detail: null });
          },
        },
      });
      setMeta(created);
      setNotice(t.exportReadyTitle);
    } catch {
      setError(t.exportError);
    } finally {
      setBusy(false);
    }
  };

  const handleShare = async () => {
    if (!meta || busy) return;
    setBusy(true);
    setError(null);
    const result = await shareBundleFile(meta.uri);
    if (result.status === 'shared') {
      setNotice(t.exportSharedNotice);
    } else if (result.status === 'unavailable') {
      setNotice(t.exportShareUnavailable);
    } else {
      setNotice(t.exportShareFailed);
    }
    setBusy(false);
  };

  const includedCount = meta
    ? meta.manifest.documents.length + meta.manifest.items.filter((item) => item.included).length
    : 0;

  return (
    <ScrollView
      className="flex-1 bg-background"
      style={styles.screen}
      contentContainerStyle={styles.content}
      accessibilityLabel={t.exportTitle}
      testID="export-screen"
    >
      <HStack className="items-center justify-between gap-2">
        <Text
          testID="export-title"
          size="2xl"
          bold
          className="text-foreground"
          style={isUrdu ? styles.urduTitle : undefined}
        >
          {t.exportTitle}
        </Text>
        <Button
          testID="export-back-home"
          variant="ghost"
          size="sm"
          accessibilityLabel={t.backHome}
          onPress={() => router.replace('/home')}
          style={styles.smallButton}
        >
          <ButtonText>{t.backHome}</ButtonText>
        </Button>
      </HStack>

      <Text
        className="text-muted-foreground"
        style={isUrdu ? styles.urduBody : undefined}
      >
        {t.exportIntro}
      </Text>
      {!vaultAvailable ? (
        <Text testID="export-session-note" size="xs" className="text-warning">
          {t.exportSessionNote}
        </Text>
      ) : null}

      {error ? (
        <Text testID="export-error" className="text-destructive" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      {notice ? (
        <Text testID="export-notice" size="sm" className="text-success" accessibilityLiveRegion="polite">
          {notice}
        </Text>
      ) : null}

      <Card className="gap-2 border-border bg-card p-3">
        <Text bold className="text-foreground" style={isUrdu ? styles.urduHeading : undefined}>
          {t.exportChecklistHeading}
        </Text>
        <Text testID="export-case-name" size="sm" className="text-foreground">
          {`${t.exportCaseLabel}: ${caseRecord.name || t.complaintErrors.name_required}`}
        </Text>
        <Text testID="export-statement-length" size="sm" className="text-foreground">
          {`${t.exportStatementLabel}: ${caseRecord.statement.length} / ${STATEMENT_MAX_CHARS}`}
        </Text>
        <Text size="sm" className="text-muted-foreground">
          {t.exportPdfList}
        </Text>
        <Text testID="export-evidence-count" size="sm" className="text-foreground">
          {`${t.exportEvidenceCountPrefix}: ${items.length}`}
        </Text>
        <Text size="xs" className="text-muted-foreground" style={isUrdu ? styles.urduBody : undefined}>
          {t.exportKeepLocalNote}
        </Text>
        <Button
          testID="export-generate"
          accessibilityLabel={t.exportGenerate}
          isDisabled={busy}
          disabled={busy}
          onPress={() => {
            void handleGenerate();
          }}
          style={styles.action}
        >
          <ButtonText>{busy ? t.exportGenerating : t.exportGenerate}</ButtonText>
        </Button>
      </Card>

      {contentItems.length > 0 ? (
        <Card testID="export-size-guard" className="gap-2 border-border bg-card p-3">
          <Text bold className="text-foreground" style={isUrdu ? styles.urduHeading : undefined}>
            {t.exportSizeGuardHeading}
          </Text>
          <Text testID="export-size-slots" size="xs" className="text-muted-foreground">
            {`${t.exportSizeSlotsPrefix}: ${guard.includedIds.length} / ${guard.slots}`}
          </Text>
          {guard.warnings.includes('over-file-limit') ? (
            <Text
              testID="export-guard-warning-over-file-limit"
              size="xs"
              className="text-warning"
              accessibilityLiveRegion="polite"
            >
              {t.exportSizeOverFileWarning}
            </Text>
          ) : null}
          {guard.warnings.includes('file-too-large') ? (
            <Text
              testID="export-guard-warning-too-large"
              size="xs"
              className="text-warning"
              accessibilityLiveRegion="polite"
            >
              {t.exportSizeTooLargeWarning}
            </Text>
          ) : null}
          {guard.warnings.includes('left-out-by-choice') ? (
            <Text testID="export-guard-warning-choice" size="xs" className="text-warning">
              {t.exportSizeLeftOutWarning}
            </Text>
          ) : null}
          <Text size="xs" className="text-muted-foreground" style={isUrdu ? styles.urduBody : undefined}>
            {t.exportSuggestionNote}
          </Text>
          <VStack space="sm" className="gap-2">
            {contentItems.map((item) => {
              const tooLarge = guard.overSizeIds.includes(item.id);
              const kept = keptIds.has(item.id);
              return (
                <Box
                  key={item.id}
                  testID={`export-guard-item-${item.id}`}
                  className="gap-2 rounded-lg border border-border p-2"
                >
                  <Text bold size="sm" className="text-foreground">
                    {`${item.fileName} • ${formatBytes(item.sizeBytes)}`}
                  </Text>
                  <Text size="xs" className="text-muted-foreground">
                    {`${item.sourceType}${item.quality ? ` • ${item.quality}` : ''} • ${item.privacyTier ?? 'T1'}`}
                  </Text>
                  {tooLarge ? (
                    <Text testID={`export-guard-too-large-${item.id}`} size="xs" className="text-warning">
                      {t.exportReasons['over-10mb']}
                    </Text>
                  ) : (
                    <Button
                      testID={`export-guard-toggle-${item.id}`}
                      variant={kept ? 'outline' : 'default'}
                      size="sm"
                      accessibilityLabel={kept ? t.exportDropItem : t.exportKeepItem}
                      onPress={() => toggleKeep(item.id)}
                      style={styles.action}
                    >
                      <ButtonText>{kept ? t.exportDropItem : t.exportKeepItem}</ButtonText>
                    </Button>
                  )}
                </Box>
              );
            })}
          </VStack>
        </Card>
      ) : null}

      {meta ? (
        <Card testID="export-result" className="gap-2 border-border bg-card p-3">
          <Text bold className="text-foreground" style={isUrdu ? styles.urduHeading : undefined}>
            {t.exportReadyTitle}
          </Text>
          <Text testID="export-file-name" size="sm" className="text-foreground">
            {meta.fileName}
          </Text>
          <Text testID="export-size" size="sm" className="text-foreground">
            {`${t.exportSizeLabel}: ${formatBytes(meta.sizeBytes)}`}
          </Text>
          <Text testID="export-included-count" size="sm" className="text-foreground">
            {`${t.exportIncludedLabel}: ${includedCount}`}
          </Text>

          <Text bold size="sm" className="text-foreground">
            {t.exportExcludedHeading}
          </Text>
          {meta.manifest.excluded.length === 0 ? (
            <Text testID="export-excluded-none" size="xs" className="text-muted-foreground">
              {t.exportNoExcluded}
            </Text>
          ) : (
            <VStack space="xs" className="gap-1">
              {meta.manifest.excluded.map((entry) => (
                <Text
                  key={`${entry.id}-${entry.reason}`}
                  testID={`export-excluded-${entry.id}`}
                  size="xs"
                  className="text-warning"
                  style={isUrdu ? styles.urduBody : undefined}
                >
                  {`${entry.fileName}: ${t.exportReasons[entry.reason] ?? t.exportReasonUnknown}`}
                </Text>
              ))}
            </VStack>
          )}

          <Button
            testID="export-share"
            variant="outline"
            accessibilityLabel={t.exportShare}
            isDisabled={busy}
            disabled={busy}
            onPress={() => {
              void handleShare();
            }}
            style={styles.action}
          >
            <ButtonText>{t.exportShare}</ButtonText>
          </Button>
        </Card>
      ) : null}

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
  smallButton: {
    minHeight: 48,
    minWidth: 48,
  },
  action: {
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
