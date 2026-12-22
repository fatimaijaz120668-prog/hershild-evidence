import { useRouter } from 'expo-router';
import { useShareIntentContext } from 'expo-share-intent';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet } from 'react-native';

import { HelplineStrip } from '../components/HelplineStrip';
import { Box } from '../components/ui/box';
import { Button, ButtonText } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { HStack } from '../components/ui/hstack';
import { Input, InputField } from '../components/ui/input';
import { Text } from '../components/ui/text';
import { Textarea, TextareaInput } from '../components/ui/textarea';
import { VStack } from '../components/ui/vstack';
import { strings } from '../i18n/strings';
import {
  MAX_INTAKE_FILES,
  type ArtifactDraft,
  type IntakeSourceMethod,
  type IntakeSourceType,
} from '../schemas/intake';
import {
  IntakePickerError,
  capturePhotoWithCamera,
  pickAudioFiles,
  pickDocumentFiles,
  pickImageFromGallery,
  pickVideoFiles,
} from '../services/intakePickers';
import {
  IntakeError,
  createTextArtifact,
  deletePrivateCopy,
  copyPickedFileToPrivateStorage,
  type PickedIntakeFile,
} from '../services/intakeService';
import { withDefaultQuality } from '../services/qualityService';
import { formatBytes } from '../services/intakeGuards';
import { formatParserInsight } from '../services/parserInsight';
import { shortFingerprint } from '../services/sha256';
import {
  deleteArtifactFromVault,
  persistArtifactToVault,
} from '../services/vaultService';
import { recordDuplicateAttempt } from '../services/duplicateService';
import {
  shareIntentToIntakeSelection,
  sharedIntakeKey,
  type SharedIntakeEntry,
} from '../services/shareIntentIntake';
import { useConsentStore } from '../store/consentStore';
import { useIntakeStore } from '../store/intakeStore';
import { colors, spacing } from '../theme/tokens';

export function AddEvidenceScreen() {
  const router = useRouter();
  const language = useConsentStore((state) => state.language);
  const items = useIntakeStore((state) => state.items);
  const addItem = useIntakeStore((state) => state.addItem);
  const removeItem = useIntakeStore((state) => state.removeItem);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [linkText, setLinkText] = useState('');
  const [noteText, setNoteText] = useState('');
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntentContext();
  const handledShareKey = useRef<string | null>(null);
  const t = strings[language];
  const isUrdu = language === 'ur';

  const errorMessageFor = (caught: unknown): string => {
    if (caught instanceof IntakeError || caught instanceof IntakePickerError) {
      return t.intakeErrors[caught.code];
    }
    return t.intakeErrors.generic;
  };

  const sourceLabel = (sourceType: IntakeSourceType): string => {
    switch (sourceType) {
      case 'screenshot_photo':
        return t.pathScreenshotPhoto;
      case 'chat_export':
        return t.pathChatExport;
      case 'link':
        return t.pathLink;
      case 'audio':
        return t.pathAudio;
      case 'video':
        return t.pathVideo;
      case 'document':
        return t.pathDocument;
      case 'manual_note':
        return t.pathManualNote;
      default:
        return sourceType;
    }
  };

  const ingestEntries = async (
    entries: SharedIntakeEntry[],
    sourceMethod: IntakeSourceMethod,
  ): Promise<number> => {
    let added = 0;
    for (const { file, sourceType } of entries) {
      try {
        const existingCount = useIntakeStore.getState().items.length;
        const draft = withDefaultQuality(
          await copyPickedFileToPrivateStorage({
            file,
            sourceType,
            sourceMethod,
            existingCount,
          }),
        );
        const result = addItem(draft);
        if (!result.ok) {
          deletePrivateCopy(draft.localUri);
          if (result.code === 'duplicate_digest') {
            setNotice(t.duplicateNotice);
            if (result.existingId) {
              void recordDuplicateAttempt({ existingId: result.existingId, duplicate: draft });
            }
            continue;
          }
          setError(
            result.code === 'too_many_files'
              ? t.intakeErrors.too_many_files
              : t.intakeErrors.copy_failed,
          );
          break;
        }
        added += 1;
        void persistArtifactToVault(result.item);
      } catch (caught) {
        setError(errorMessageFor(caught));
        break;
      }
    }
    return added;
  };

  useEffect(() => {
    if (!hasShareIntent) {
      handledShareKey.current = null;
      return;
    }
    const key = sharedIntakeKey(shareIntent);
    if (handledShareKey.current === key) {
      return;
    }
    handledShareKey.current = key;
    const selection = shareIntentToIntakeSelection(shareIntent);
    if (selection.accepted.length === 0) {
      setNotice(null);
      setError(
        selection.hasText
          ? t.shareSheetTextUnsupported
          : t.intakeErrors.unsupported_type,
      );
      resetShareIntent();
      return;
    }
    const runSharedIntake = async () => {
      setBusy(true);
      setError(null);
      setNotice(null);
      try {
        const added = await ingestEntries(selection.accepted, 'share_sheet');
        if (selection.unsupportedCount > 0) {
          setError(t.shareSheetUnsupportedFiles);
        }
        if (added > 0) {
          setNotice(`${t.addedNoticePrefix} ${added}`);
        }
      } finally {
        setBusy(false);
        resetShareIntent();
      }
    };
    void runSharedIntake();
  }, [hasShareIntent, shareIntent, resetShareIntent, t]);

  const runPicker = async (
    picker: () => Promise<PickedIntakeFile | PickedIntakeFile[] | null>,
    sourceType: IntakeSourceType,
    sourceMethod: IntakeSourceMethod,
  ) => {
    if (busy) {
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const picked = await picker();
      if (!picked) {
        return;
      }
      const files = Array.isArray(picked) ? picked : [picked];
      if (files.length === 0) {
        return;
      }
      const added = await ingestEntries(
        files.map((file) => ({ file, sourceType })),
        sourceMethod,
      );
      if (added > 0) {
        setNotice(`${t.addedNoticePrefix} ${added}`);
      }
    } catch (caught) {
      setError(errorMessageFor(caught));
    } finally {
      setBusy(false);
    }
  };

  const saveTextEntry = async (sourceType: 'link' | 'manual_note', text: string) => {
    if (busy) return;
    if (text.trim().length === 0) {
      setError(t.pathEmptyText);
      setNotice(null);
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const draft = withDefaultQuality(
        await createTextArtifact({
          sourceType,
          text,
          existingCount: useIntakeStore.getState().items.length,
        }),
      );
      const result = addItem(draft);
      if (!result.ok) {
        deletePrivateCopy(draft.localUri);
        if (result.code === 'duplicate_digest') {
          setNotice(t.duplicateNotice);
          if (result.existingId) {
            void recordDuplicateAttempt({ existingId: result.existingId, duplicate: draft });
          }
        } else {
          setError(
            result.code === 'too_many_files'
              ? t.intakeErrors.too_many_files
              : t.intakeErrors.copy_failed,
          );
        }
        return;
      }
      void persistArtifactToVault(result.item);
      if (sourceType === 'link') setLinkText('');
      else setNoteText('');
      setNotice(`${t.addedNoticePrefix} 1`);
    } catch (caught) {
      setError(errorMessageFor(caught));
    } finally {
      setBusy(false);
    }
  };

  const confirmRemove = (item: ArtifactDraft) => {
    const removed = removeItem(item.id);
    if (removed) {
      deletePrivateCopy(removed.localUri);
      void deleteArtifactFromVault(removed.id);
      setNotice(null);
    }
  };

  const handleRemove = (item: ArtifactDraft) => {
    Alert.alert(
      t.removeTitle,
      t.removeConfirmBody.replace('{name}', item.fileName),
      [
        { text: t.cancel, style: 'cancel' },
        { text: t.remove, style: 'destructive', onPress: () => confirmRemove(item) },
      ],
    );
  };

  return (
    <ScrollView
      className="flex-1 bg-background"
      style={styles.screen}
      contentContainerStyle={styles.content}
      accessibilityLabel="Add evidence"
    >
      <HStack className="items-center justify-between" space="sm">
        <Text size="2xl" bold className="text-foreground" style={isUrdu ? styles.urduTitle : undefined}>
          {t.addEvidenceTitle}
        </Text>
        <Button
          testID="intake-back-home"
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
        {t.addEvidenceIntro}
      </Text>
      <Text
        size="xs"
        className="text-muted-foreground"
        style={isUrdu ? styles.urduBody : undefined}
      >
        {t.addEvidenceLimits}
      </Text>

      {hasShareIntent ? (
        <Text testID="share-sheet-heading" size="sm" bold className="text-primary">
          {t.shareSheetTitle}
        </Text>
      ) : null}
      {error ? (
        <Text testID="intake-error" className="text-destructive" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      {notice ? (
        <Text testID="intake-notice" size="sm" className="text-success">
          {notice}
        </Text>
      ) : null}

      <VStack space="sm" className="gap-3">
        <Card testID="path-screenshot-photo" className="gap-2 border-border bg-card p-3">
          <Text bold className="text-foreground" style={isUrdu ? styles.urduHeading : undefined}>
            {t.pathScreenshotPhoto}
          </Text>
          <HStack space="sm" className="flex-wrap gap-2">
            <Button
              testID="intake-take-photo"
              variant="outline"
              accessibilityLabel={t.takePhoto}
              isDisabled={busy}
              disabled={busy}
              onPress={() => runPicker(capturePhotoWithCamera, 'screenshot_photo', 'camera')}
              style={styles.action}
            >
              <ButtonText>{t.takePhoto}</ButtonText>
            </Button>
            <Button
              testID="intake-choose-photo"
              accessibilityLabel={t.choosePhoto}
              isDisabled={busy}
              disabled={busy}
              onPress={() => runPicker(pickImageFromGallery, 'screenshot_photo', 'gallery')}
              style={styles.action}
            >
              <ButtonText>{t.choosePhoto}</ButtonText>
            </Button>
          </HStack>
        </Card>

        <Card testID="path-chat-export" className="gap-2 border-border bg-card p-3">
          <Text bold className="text-foreground" style={isUrdu ? styles.urduHeading : undefined}>
            {t.pathChatExport}
          </Text>
          <Text size="xs" className="text-muted-foreground">
            {t.pathChatExportHint}
          </Text>
          <Button
            testID="intake-chat-export"
            variant="outline"
            accessibilityLabel={t.importChatExport}
            isDisabled={busy}
            disabled={busy}
            onPress={() =>
              runPicker(
                () => pickDocumentFiles('chat_export'),
                'chat_export',
                'document_picker',
              )
            }
            style={styles.action}
          >
            <ButtonText>{t.importChatExport}</ButtonText>
          </Button>
        </Card>

        <Card testID="path-link-profile" className="gap-2 border-border bg-card p-3">
          <Text bold className="text-foreground" style={isUrdu ? styles.urduHeading : undefined}>
            {t.pathLink}
          </Text>
          <Text size="xs" className="text-muted-foreground" style={isUrdu ? styles.urduBody : undefined}>
            {t.pathLinkHint}
          </Text>
          <Input className="border-border">
            <InputField
              testID="intake-link-input"
              value={linkText}
              maxLength={2000}
              placeholder={t.pathLinkPlaceholder}
              accessibilityLabel={t.pathLinkPlaceholder}
              onChangeText={setLinkText}
            />
          </Input>
          <Button
            testID="intake-save-link"
            variant="outline"
            accessibilityLabel={t.pathLinkSave}
            isDisabled={busy}
            disabled={busy}
            onPress={() => {
              void saveTextEntry('link', linkText);
            }}
            style={styles.action}
          >
            <ButtonText>{t.pathLinkSave}</ButtonText>
          </Button>
        </Card>

        <Card testID="path-audio" className="gap-2 border-border bg-card p-3">
          <Text bold className="text-foreground" style={isUrdu ? styles.urduHeading : undefined}>
            {t.pathAudio}
          </Text>
          <Text size="xs" className="text-muted-foreground" style={isUrdu ? styles.urduBody : undefined}>
            {t.pathAudioHint}
          </Text>
          <Button
            testID="intake-choose-audio"
            variant="outline"
            accessibilityLabel={t.pathAudioPick}
            isDisabled={busy}
            disabled={busy}
            onPress={() =>
              runPicker(pickAudioFiles, 'audio', 'document_picker')
            }
            style={styles.action}
          >
            <ButtonText>{t.pathAudioPick}</ButtonText>
          </Button>
        </Card>

        <Card testID="path-video" className="gap-2 border-border bg-card p-3">
          <Text bold className="text-foreground" style={isUrdu ? styles.urduHeading : undefined}>
            {t.pathVideo}
          </Text>
          <Text size="xs" className="text-muted-foreground" style={isUrdu ? styles.urduBody : undefined}>
            {t.pathVideoHint}
          </Text>
          <Button
            testID="intake-choose-video"
            variant="outline"
            accessibilityLabel={t.pathVideoPick}
            isDisabled={busy}
            disabled={busy}
            onPress={() =>
              runPicker(pickVideoFiles, 'video', 'document_picker')
            }
            style={styles.action}
          >
            <ButtonText>{t.pathVideoPick}</ButtonText>
          </Button>
        </Card>

        <Card testID="path-document" className="gap-2 border-border bg-card p-3">
          <Text bold className="text-foreground" style={isUrdu ? styles.urduHeading : undefined}>
            {t.pathDocument}
          </Text>
          <Text size="xs" className="text-muted-foreground">
            {t.pathDocumentHint}
          </Text>
          <Button
            testID="intake-choose-document"
            variant="outline"
            accessibilityLabel={t.chooseDocument}
            isDisabled={busy}
            disabled={busy}
            onPress={() =>
              runPicker(() => pickDocumentFiles('document'), 'document', 'document_picker')
            }
            style={styles.action}
          >
            <ButtonText>{t.chooseDocument}</ButtonText>
          </Button>
        </Card>

        <Card testID="path-manual-note" className="gap-2 border-border bg-card p-3">
          <Text bold className="text-foreground" style={isUrdu ? styles.urduHeading : undefined}>
            {t.pathManualNote}
          </Text>
          <Text size="xs" className="text-muted-foreground" style={isUrdu ? styles.urduBody : undefined}>
            {t.pathManualHint}
          </Text>
          <Textarea className="border-border">
            <TextareaInput
              testID="intake-note-input"
              value={noteText}
              maxLength={2000}
              placeholder={t.pathManualPlaceholder}
              accessibilityLabel={t.pathManualPlaceholder}
              onChangeText={setNoteText}
            />
          </Textarea>
          <Button
            testID="intake-save-note"
            variant="outline"
            accessibilityLabel={t.pathManualSave}
            isDisabled={busy}
            disabled={busy}
            onPress={() => {
              void saveTextEntry('manual_note', noteText);
            }}
            style={styles.action}
          >
            <ButtonText>{t.pathManualSave}</ButtonText>
          </Button>
        </Card>
      </VStack>

      <Card className="gap-2 border-border bg-card p-3">
        <Text testID="intake-count" bold className="text-foreground">
          {`${t.savedCountPrefix}: ${items.length} / ${MAX_INTAKE_FILES}`}
        </Text>
        <Text size="xs" className="text-muted-foreground" style={isUrdu ? styles.urduBody : undefined}>
          {t.addEvidencePrivateNote}
        </Text>
        {items.length === 0 ? (
          <Text testID="intake-empty" className="text-muted-foreground">
            {t.addEvidenceEmpty}
          </Text>
        ) : (
          <VStack space="sm" className="gap-2">
            {items.map((item) => (
              <Box
                key={item.id}
                testID={`intake-item-${item.id}`}
                className="flex-row items-center justify-between gap-2 rounded-lg border border-border p-2"
              >
                <VStack className="flex-1 gap-1">
                  <Text bold className="text-foreground">
                    {item.fileName}
                  </Text>
                  <Text size="xs" className="text-muted-foreground">
                    {`${sourceLabel(item.sourceType)} • ${formatBytes(item.sizeBytes)}`}
                  </Text>
                  <Text
                    testID={`intake-fingerprint-${item.id}`}
                    size="xs"
                    className="text-muted-foreground"
                  >
                    {`${t.fingerprintPrefix}: ${shortFingerprint(item.sha256)}…`}
                  </Text>
                  {formatParserInsight(item.parserSummary, t) ? (
                    <Text
                      testID={`intake-insight-${item.id}`}
                      size="xs"
                      className="text-primary"
                    >
                      {formatParserInsight(item.parserSummary, t)}
                    </Text>
                  ) : null}
                  {item.quality ? (
                    <Text
                      testID={`intake-quality-${item.id}`}
                      size="xs"
                      className="text-muted-foreground"
                    >
                      {`${t.qualityPrefix}: ${t.qualityLabels[item.quality]}${item.qualityReason ? ` — ${item.qualityReason}` : ''}`}
                    </Text>
                  ) : null}
                </VStack>
                <Button
                  testID={`intake-remove-${item.id}`}
                  variant="outline"
                  size="sm"
                  accessibilityLabel={`${t.remove} ${item.fileName}`}
                  onPress={() => handleRemove(item)}
                  style={styles.removeButton}
                >
                  <ButtonText>{t.remove}</ButtonText>
                </Button>
              </Box>
            ))}
          </VStack>
        )}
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
  smallButton: {
    minHeight: 48,
    minWidth: 48,
  },
  action: {
    minHeight: 48,
  },
  removeButton: {
    minHeight: 48,
    minWidth: 48,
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
