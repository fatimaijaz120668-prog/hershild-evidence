import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Image, ScrollView, StyleSheet, View } from 'react-native';

import { HelplineStrip } from '../components/HelplineStrip';
import { Box } from '../components/ui/box';
import { Button, ButtonText } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { HStack } from '../components/ui/hstack';
import { Input, InputField } from '../components/ui/input';
import { Text } from '../components/ui/text';
import { VStack } from '../components/ui/vstack';
import { strings } from '../i18n/strings';
import { STATEMENT_MAX_CHARS } from '../schemas/case';
import type { ArtifactDraft } from '../schemas/intake';
import { privacyTiers, type PrivacyTier, type RedactionBox } from '../schemas/privacy';
import type { TimelineEvent } from '../schemas/timeline';
import {
  createComplaintBundle,
  shareBundleFile,
  type ExportBundleMeta,
} from '../services/exportService';
import { formatBytes } from '../services/intakeGuards';
import {
  preparePrivacyEvidence,
  requiresExplicitT4,
} from '../services/privacyService';
import {
  evaluateSizeGuard,
  isEvidenceContentTier,
} from '../services/sizeGuard';
import { base64ToBytes } from '../services/base64';
import {
  requestOtsAnchor,
  writeOtsProofBesideBundle,
  type OtsAnchorResult,
} from '../services/otsService';
import { sha256Hex } from '../services/sha256';
import { persistArtifactToVault } from '../services/vaultService';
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
  const [anchorOptIn, setAnchorOptIn] = useState(false);
  const [anchor, setAnchor] = useState<{
    result: OtsAnchorResult;
    proofUri?: string;
  } | null>(null);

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

  const updateItemAndPersist = (item: ArtifactDraft, patch: Partial<ArtifactDraft>) => {
    const updated = useIntakeStore.getState().updateItem(item.id, patch);
    if (updated) {
      setMeta(null);
      setNotice(null);
      void persistArtifactToVault(updated);
    }
    return updated;
  };

  const applyTier = (item: ArtifactDraft, tier: PrivacyTier) => {
    updateItemAndPersist(item, { privacyTier: tier });
    setSelectedIds(null);
  };

  const handleSelectTier = (item: ArtifactDraft, tier: PrivacyTier) => {
    const current = item.privacyTier ?? 'T1';
    if (tier === current) return;
    if (requiresExplicitT4(current, tier)) {
      Alert.alert(t.privacyT4ConfirmTitle, t.privacyT4ConfirmBody, [
        { text: t.cancel, style: 'cancel' },
        {
          text: t.privacyT4ConfirmButton,
          style: 'destructive',
          onPress: () => applyTier(item, tier),
        },
      ]);
      return;
    }
    applyTier(item, tier);
  };

  const isPngItem = (item: ArtifactDraft) =>
    item.mimeType === 'image/png' || item.fileName.toLowerCase().endsWith('.png');

  const addRedactionBox = (item: ArtifactDraft) => {
    const boxes = item.redactionBoxes ?? [];
    if (boxes.length >= 20) return;
    updateItemAndPersist(item, {
      redactionBoxes: [...boxes, { x: 0.1, y: 0.1, width: 0.8, height: 0.2 }],
    });
  };

  const updateRedactionBox = (
    item: ArtifactDraft,
    index: number,
    field: keyof RedactionBox,
    raw: string,
  ) => {
    const numeric = Number(raw.replace(',', '.'));
    if (!Number.isFinite(numeric)) return;
    const value = Math.max(0, Math.min(1, numeric / 100));
    const boxes = (item.redactionBoxes ?? []).map((box, boxIndex) => {
      if (boxIndex !== index) return box;
      if (field === 'x' || field === 'y') {
        return { ...box, [field]: value };
      }
      const minimum = 0.01;
      const maximum = Math.max(minimum, 1 - (field === 'width' ? box.x : box.y));
      return { ...box, [field]: Math.max(minimum, Math.min(maximum, value)) };
    });
    updateItemAndPersist(item, { redactionBoxes: boxes });
  };

  const removeRedactionBox = (item: ArtifactDraft, index: number) => {
    const boxes = (item.redactionBoxes ?? []).filter((_, boxIndex) => boxIndex !== index);
    updateItemAndPersist(item, { redactionBoxes: boxes });
  };

  const handleGenerate = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    setAnchor(null);
    try {
      const created = await createComplaintBundle({
        caseRecord: useCaseStore.getState().caseRecord,
        events,
        items: useIntakeStore.getState().items,
        language,
        selectedIds,
        deps: {
          prepareEvidence: (input) => preparePrivacyEvidence(input),
          appendAudit: async () => {
            const vault = await getVaultStore();
            await vault?.appendAudit({ action: 'exported', detail: null });
          },
        },
      });
      setMeta(created);
      setNotice(t.exportReadyTitle);
      if (anchorOptIn) {
        const digestHex = sha256Hex(created.bundle.zipBytes);
        const anchorResult = await requestOtsAnchor({
          digestHex,
          optedIn: true,
          now: created.generatedAt,
        });
        if (anchorResult.status === 'created') {
          try {
            const files = await writeOtsProofBesideBundle({
              bundleUri: created.uri,
              digestHex,
              calendarUrl: anchorResult.calendarUrl,
              createdAt: anchorResult.createdAt,
              proofBytes: base64ToBytes(anchorResult.proofBase64),
            });
            setAnchor({ result: anchorResult, proofUri: files.proofUri });
          } catch {
            setAnchor({ result: anchorResult });
          }
        } else {
          setAnchor({ result: anchorResult });
        }
      }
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

      <Card testID="export-ots-card" className="gap-2 border-border bg-card p-3">
        <Text bold className="text-foreground" style={isUrdu ? styles.urduHeading : undefined}>
          {t.otsHeading}
        </Text>
        <Text size="xs" className="text-muted-foreground" style={isUrdu ? styles.urduBody : undefined}>
          {t.otsOptInHint}
        </Text>
        <Button
          testID="export-ots-toggle"
          variant={anchorOptIn ? 'default' : 'outline'}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: anchorOptIn }}
          accessibilityLabel={t.otsOptInLabel}
          isDisabled={busy}
          disabled={busy}
          onPress={() => {
            setAnchorOptIn((value) => !value);
            setAnchor(null);
          }}
          style={styles.action}
        >
          <ButtonText>{`${anchorOptIn ? '☑' : '☐'} ${t.otsOptInLabel}`}</ButtonText>
        </Button>
        {anchor ? (
          <Box testID="export-ots-status" className="gap-1 rounded-lg border border-border p-2">
            <Text
              testID="export-ots-status-text"
              size="xs"
              bold
              className={anchor.result.status === 'created' ? 'text-success' : 'text-warning'}
            >
              {anchor.result.status === 'created'
                ? t.otsCreatedStatus
                : t.otsNotCreatedStatus}
            </Text>
            {anchor.result.status === 'not-created' ? (
              <Text testID="export-ots-reason" size="xs" className="text-warning">
                {t.otsReasons[anchor.result.reason] ?? t.otsReasonUnknown}
              </Text>
            ) : null}
            <Text testID="export-ots-digest" size="xs" className="text-muted-foreground">
              {`${t.otsDigestPrefix}: ${anchor.result.digestHex.slice(0, 16)}…`}
            </Text>
            {anchor.proofUri ? (
              <Text testID="export-ots-proof" size="xs" className="text-muted-foreground">
                {`${t.otsProofSavedPrefix}: ${anchor.proofUri}`}
              </Text>
            ) : null}
          </Box>
        ) : null}
      </Card>

      {items.length > 0 ? (
        <Card testID="export-privacy-card" className="gap-3 border-border bg-card p-3">
          <Text bold className="text-foreground" style={isUrdu ? styles.urduHeading : undefined}>
            {t.privacySectionHeading}
          </Text>
          <Text size="xs" className="text-muted-foreground" style={isUrdu ? styles.urduBody : undefined}>
            {t.privacyIntimateNote}
          </Text>
          {items.map((item) => {
            const tier = item.privacyTier ?? 'T1';
            const boxes = item.redactionBoxes ?? [];
            const png = isPngItem(item);
            return (
              <Box
                key={item.id}
                testID={`privacy-item-${item.id}`}
                className="gap-2 rounded-lg border border-border p-2"
              >
                <Text bold size="sm" className="text-foreground">
                  {item.fileName}
                </Text>
                <Text testID={`privacy-current-${item.id}`} size="xs" className="text-primary">
                  {`${t.privacyTierPrefix}: ${tier}`}
                </Text>
                <HStack space="sm" className="flex-wrap gap-2">
                  {privacyTiers.map((option) => (
                    <Button
                      key={option}
                      testID={`privacy-tier-${item.id}-${option}`}
                      variant={tier === option ? 'default' : 'outline'}
                      size="sm"
                      accessibilityLabel={`${option}: ${t.privacyTierDescriptions[option]}`}
                      onPress={() => handleSelectTier(item, option)}
                      style={styles.tierButton}
                    >
                      <ButtonText>{option}</ButtonText>
                    </Button>
                  ))}
                </HStack>
                <Text
                  testID={`privacy-description-${item.id}`}
                  size="xs"
                  className="text-muted-foreground"
                  style={isUrdu ? styles.urduBody : undefined}
                >
                  {t.privacyTierDescriptions[tier]}
                </Text>

                <Text size="xs" className="text-muted-foreground">
                  {t.privacyDescriptionLabel}
                </Text>
                <Input className="border-border">
                  <InputField
                    testID={`privacy-item-description-${item.id}`}
                    value={item.description ?? ''}
                    maxLength={500}
                    accessibilityLabel={t.privacyDescriptionLabel}
                    onChangeText={(value: string) => {
                      useIntakeStore.getState().updateItem(item.id, { description: value });
                    }}
                    onBlur={() => {
                      const current = useIntakeStore
                        .getState()
                        .items.find((entry) => entry.id === item.id);
                      if (current) {
                        void persistArtifactToVault(current);
                        setMeta(null);
                      }
                    }}
                  />
                </Input>

                {tier === 'T2' ? (
                  <Box
                    testID={`privacy-redaction-${item.id}`}
                    className="gap-2 rounded-lg border border-border p-2"
                  >
                    <Text bold size="sm" className="text-foreground">
                      {t.privacyRedactionHeading}
                    </Text>
                    <Text size="xs" className="text-muted-foreground" style={isUrdu ? styles.urduBody : undefined}>
                      {t.privacyRedactionHint}
                    </Text>
                    {!png ? (
                      <Text
                        testID={`privacy-redaction-png-only-${item.id}`}
                        size="xs"
                        className="text-warning"
                      >
                        {t.privacyRedactionPngOnly}
                      </Text>
                    ) : null}
                    {boxes.length === 0 ? (
                      <Text
                        testID={`privacy-redaction-needed-${item.id}`}
                        size="xs"
                        className="text-warning"
                      >
                        {t.privacyRedactionNeeded}
                      </Text>
                    ) : null}
                    {png ? (
                      <View style={styles.preview}>
                        <Image
                          testID={`privacy-preview-${item.id}`}
                          source={{ uri: item.localUri }}
                          style={styles.previewImage}
                          resizeMode="contain"
                        />
                        {boxes.map((box, index) => (
                          <View
                            key={`${item.id}-overlay-${index}`}
                            testID={`privacy-box-overlay-${item.id}-${index}`}
                            style={[
                              styles.overlayBox,
                              {
                                left: `${Math.round(box.x * 100)}%` as `${number}%`,
                                top: `${Math.round(box.y * 100)}%` as `${number}%`,
                                width: `${Math.round(box.width * 100)}%` as `${number}%`,
                                height: `${Math.round(box.height * 100)}%` as `${number}%`,
                              },
                            ]}
                          />
                        ))}
                      </View>
                    ) : null}
                    {boxes.map((box, index) => (
                      <Box key={`${item.id}-box-${index}`} className="gap-1 rounded border border-border p-2">
                        <Text size="xs" bold className="text-foreground">
                          {`${t.privacyBoxPrefix} ${index + 1}`}
                        </Text>
                        <HStack space="sm" className="gap-2">
                          {(
                            [
                              ['x', box.x, t.privacyBoxX],
                              ['y', box.y, t.privacyBoxY],
                              ['width', box.width, t.privacyBoxW],
                              ['height', box.height, t.privacyBoxH],
                            ] as const
                          ).map(([field, value, label]) => (
                            <Box key={field} className="flex-1 gap-1">
                              <Text size="xs" className="text-muted-foreground">
                                {label}
                              </Text>
                              <Input className="border-border">
                                <InputField
                                  testID={`privacy-box-${item.id}-${index}-${field}`}
                                  value={String(Math.round(value * 100))}
                                  keyboardType="numeric"
                                  accessibilityLabel={label}
                                  onChangeText={(text: string) =>
                                    updateRedactionBox(item, index, field, text)
                                  }
                                />
                              </Input>
                            </Box>
                          ))}
                        </HStack>
                        <Button
                          testID={`privacy-remove-box-${item.id}-${index}`}
                          variant="outline"
                          size="sm"
                          accessibilityLabel={t.privacyRemoveBox}
                          onPress={() => removeRedactionBox(item, index)}
                          style={styles.action}
                        >
                          <ButtonText>{t.privacyRemoveBox}</ButtonText>
                        </Button>
                      </Box>
                    ))}
                    <Button
                      testID={`privacy-add-box-${item.id}`}
                      variant="outline"
                      size="sm"
                      accessibilityLabel={t.privacyAddBox}
                      onPress={() => addRedactionBox(item)}
                      style={styles.action}
                    >
                      <ButtonText>{t.privacyAddBox}</ButtonText>
                    </Button>
                  </Box>
                ) : null}

                {tier === 'T3' ? (
                  <Text
                    testID={`privacy-t3-note-${item.id}`}
                    size="xs"
                    className="text-muted-foreground"
                    style={isUrdu ? styles.urduBody : undefined}
                  >
                    {t.privacyT3Note}
                  </Text>
                ) : null}
              </Box>
            );
          })}
        </Card>
      ) : null}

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

          {meta.keyMetadata && meta.keyMetadata.length > 0 ? (
            <Box testID="export-keys" className="gap-1 rounded-lg border border-warning p-2">
              <Text bold size="sm" className="text-foreground">
                {t.privacyKeysHeading}
              </Text>
              <Text size="xs" className="text-muted-foreground" style={isUrdu ? styles.urduBody : undefined}>
                {t.privacyKeyLocalNote}
              </Text>
              {meta.keyMetadata.map((key) => {
                const encryptedItem = items.find((item) => item.id === key.artifactId);
                return (
                  <Box key={key.keyId} testID={`export-key-${key.keyId}`} className="gap-1">
                    <Text size="xs" bold className="text-foreground">
                      {`${encryptedItem?.fileName ?? key.artifactId} • ${key.keyId}`}
                    </Text>
                    <Text size="xs" className="text-warning">
                      {`${t.privacyKeyExpiresPrefix}: ${key.keyExpiresAt}`}
                    </Text>
                    <Text testID={`export-key-value-${key.keyId}`} size="xs" className="text-foreground">
                      {`${t.privacyKeyBase64Prefix}: ${key.keyBase64}`}
                    </Text>
                  </Box>
                );
              })}
            </Box>
          ) : null}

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
  tierButton: {
    minHeight: 48,
    minWidth: 48,
  },
  preview: {
    position: 'relative',
    width: '100%',
    height: 180,
    overflow: 'hidden',
    borderRadius: 8,
    backgroundColor: '#eef2f6',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  overlayBox: {
    position: 'absolute',
    backgroundColor: '#000000',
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
