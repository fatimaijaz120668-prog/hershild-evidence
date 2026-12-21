import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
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
import type { TimelineEvent } from '../schemas/timeline';
import { SessionTimelineStore } from '../services/sessionTimelineStore';
import {
  addArtifactTag,
  getTimelineStore,
  loadTimeline,
  removeArtifactTag,
  saveManualEvent,
  type TimelineView,
} from '../services/timelineService';
import type { TimelineStore } from '../services/timelineStore';
import { useConsentStore } from '../store/consentStore';
import { useIntakeStore } from '../store/intakeStore';
import { colors, spacing } from '../theme/tokens';

const EMPTY_VIEW: TimelineView = {
  dated: [],
  undated: [],
  allTags: [],
  totalCount: 0,
  filteredCount: 0,
};

interface ManualFormState {
  title: string;
  description: string;
  eventDate: string;
}

const EMPTY_FORM: ManualFormState = {
  title: '',
  description: '',
  eventDate: '',
};

export function TimelineScreen() {
  const router = useRouter();
  const language = useConsentStore((state) => state.language);
  const t = strings[language];
  const isUrdu = language === 'ur';

  const [store, setStore] = useState<TimelineStore | null>(null);
  const [usingSession, setUsingSession] = useState(false);
  const [view, setView] = useState<TimelineView>(EMPTY_VIEW);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [queryInput, setQueryInput] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [form, setForm] = useState<ManualFormState>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tagInputs, setTagInputs] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    const resolveStore = async () => {
      try {
        const vaultStore = await getTimelineStore();
        if (cancelled) return;
        if (vaultStore) {
          setStore(vaultStore);
          setUsingSession(false);
        } else {
          setStore(new SessionTimelineStore(useIntakeStore.getState().items));
          setUsingSession(true);
        }
      } catch {
        if (!cancelled) {
          setStore(new SessionTimelineStore(useIntakeStore.getState().items));
          setUsingSession(true);
        }
      }
    };
    void resolveStore();
    return () => {
      cancelled = true;
    };
  }, []);

  const reload = useCallback(
    async (
      targetStore: TimelineStore | null = store,
      query: string = activeQuery,
      tag: string | null = activeTag,
    ) => {
      if (!targetStore) return;
      setLoading(true);
      try {
        const next = await loadTimeline(targetStore, { query, tag });
        setView(next);
        setError(null);
      } catch {
        setError(t.timelineLoadError);
      } finally {
        setLoading(false);
      }
    },
    [store, activeQuery, activeTag, t.timelineLoadError],
  );

  useEffect(() => {
    if (store) {
      void reload(store, activeQuery, activeTag);
    }
  }, [store, activeQuery, activeTag, reload]);

  const lookupError = (code: string): string => {
    if (code === 'invalid_title') return t.timelineInvalidTitle;
    if (code === 'invalid_date') return t.timelineInvalidDate;
    if (code === 'invalid_tag') return t.timelineInvalidTag;
    return t.timelineLoadError;
  };

  const handleSearch = () => {
    setActiveTag(null);
    setActiveQuery(queryInput.trim());
  };

  const handleSaveEvent = async () => {
    if (!store || busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    const result = await saveManualEvent(store, editingId, form);
    if (!result.ok) {
      setError(lookupError(result.code));
      setBusy(false);
      return;
    }
    setNotice(editingId ? t.timelineEventUpdated : t.timelineEventAdded);
    setEditingId(null);
    setForm(EMPTY_FORM);
    setBusy(false);
    await reload(store);
  };

  const startEdit = (event: TimelineEvent) => {
    setEditingId(event.id);
    setForm({
      title: event.title,
      description: event.description ?? '',
      eventDate: event.eventTime ? event.eventTime.slice(0, 10) : '',
    });
    setError(null);
    setNotice(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError(null);
  };

  const deleteEvent = async (event: TimelineEvent) => {
    if (!store) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const deleted = await store.deleteManualEvent(event.id);
      if (deleted) {
        setNotice(t.timelineEventDeleted);
      }
      if (editingId === event.id) {
        setEditingId(null);
        setForm(EMPTY_FORM);
      }
      await reload(store);
    } catch {
      setError(t.timelineLoadError);
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = (event: TimelineEvent) => {
    Alert.alert(
      t.timelineDeleteConfirmTitle,
      t.timelineDeleteConfirmBody.replace('{title}', event.title),
      [
        { text: t.timelineCancel, style: 'cancel' },
        {
          text: t.timelineDelete,
          style: 'destructive',
          onPress: () => {
            void deleteEvent(event);
          },
        },
      ],
    );
  };

  const handleAddTag = async (event: TimelineEvent) => {
    if (!store || busy || !event.artifactId) return;
    const raw = tagInputs[event.id] ?? '';
    setBusy(true);
    setError(null);
    const result = await addArtifactTag(store, event.artifactId, raw);
    if (!result.ok) {
      setError(lookupError(result.code));
      setBusy(false);
      return;
    }
    setTagInputs((current) => ({ ...current, [event.id]: '' }));
    setBusy(false);
    await reload(store);
  };

  const handleRemoveTag = async (event: TimelineEvent, tag: string) => {
    if (!store || busy || !event.artifactId) return;
    setBusy(true);
    setError(null);
    const result = await removeArtifactTag(store, event.artifactId, tag);
    if (!result.ok) {
      setError(t.timelineLoadError);
    }
    setBusy(false);
    await reload(store);
  };

  const renderEvent = (event: TimelineEvent) => (
    <Card
      key={event.id}
      testID={`timeline-event-${event.id}`}
      className="gap-2 border-border bg-card p-3"
    >
      <HStack className="items-center justify-between gap-2">
        <VStack className="flex-1 gap-1">
          <Text bold className="text-foreground">
            {event.title}
          </Text>
          <Text size="xs" className="text-muted-foreground">
            {event.eventTime
              ? event.eventTime.slice(0, 10)
              : t.timelineUndatedHeading}
          </Text>
        </VStack>
        {event.manual ? (
          <Text size="xs" bold className="text-primary">
            {t.timelineManualBadge}
          </Text>
        ) : null}
      </HStack>

      {event.description ? (
        <Text size="sm" className="text-foreground" style={isUrdu ? styles.urduBody : undefined}>
          {event.description}
        </Text>
      ) : null}

      {event.tags.length > 0 ? (
        <HStack space="sm" className="flex-wrap gap-2">
          {event.tags.map((tag) => (
            <HStack
              key={tag}
              className="items-center gap-1 rounded-full border border-border px-2 py-1"
            >
              <Text size="xs" className="text-foreground">
                {tag}
              </Text>
              {event.artifactId ? (
                <Button
                  testID={`timeline-tag-remove-${event.id}-${tag}`}
                  variant="ghost"
                  size="sm"
                  accessibilityLabel={`${t.timelineTagRemoveLabel} ${tag}`}
                  isDisabled={busy}
                  disabled={busy}
                  onPress={() => {
                    void handleRemoveTag(event, tag);
                  }}
                  style={styles.tinyButton}
                >
                  <ButtonText>×</ButtonText>
                </Button>
              ) : null}
            </HStack>
          ))}
        </HStack>
      ) : null}

      {event.manual ? (
        <HStack space="sm" className="gap-2">
          <Button
            testID={`timeline-edit-${event.id}`}
            variant="outline"
            size="sm"
            isDisabled={busy}
            disabled={busy}
            onPress={() => startEdit(event)}
            style={styles.action}
          >
            <ButtonText>{t.timelineEdit}</ButtonText>
          </Button>
          <Button
            testID={`timeline-delete-${event.id}`}
            variant="outline"
            size="sm"
            isDisabled={busy}
            disabled={busy}
            onPress={() => confirmDelete(event)}
            style={styles.action}
          >
            <ButtonText>{t.timelineDelete}</ButtonText>
          </Button>
        </HStack>
      ) : event.artifactId ? (
        <HStack space="sm" className="items-center gap-2">
          <Box className="flex-1">
            <Input className="border-border">
              <InputField
                testID={`timeline-tag-input-${event.id}`}
                value={tagInputs[event.id] ?? ''}
                placeholder={t.timelineTagPlaceholder}
                onChangeText={(value: string) =>
                  setTagInputs((current) => ({ ...current, [event.id]: value }))
                }
              />
            </Input>
          </Box>
          <Button
            testID={`timeline-tag-add-${event.id}`}
            variant="outline"
            size="sm"
            isDisabled={busy}
            disabled={busy}
            onPress={() => {
              void handleAddTag(event);
            }}
            style={styles.action}
          >
            <ButtonText>{t.timelineTagAdd}</ButtonText>
          </Button>
        </HStack>
      ) : null}
    </Card>
  );

  return (
    <ScrollView
      className="flex-1 bg-background"
      style={styles.screen}
      contentContainerStyle={styles.content}
      accessibilityLabel={t.timelineTitle}
      testID="timeline-screen"
    >
      <HStack className="items-center justify-between" space="sm">
        <Text size="2xl" bold className="text-foreground" style={isUrdu ? styles.urduTitle : undefined}>
          {t.timelineTitle}
        </Text>
        <Button
          testID="timeline-back-home"
          variant="ghost"
          size="sm"
          accessibilityLabel={t.backHome}
          onPress={() => router.replace('/home')}
          style={styles.smallButton}
        >
          <ButtonText>{t.backHome}</ButtonText>
        </Button>
      </HStack>

      <Text className="text-muted-foreground" style={isUrdu ? styles.urduBody : undefined}>
        {t.timelineIntro}
      </Text>
      {usingSession ? (
        <Text testID="timeline-session-note" size="xs" className="text-warning">
          {t.timelineSessionNote}
        </Text>
      ) : null}
      {error ? (
        <Text testID="timeline-error" className="text-destructive" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      {notice ? (
        <Text testID="timeline-notice" size="sm" className="text-success">
          {notice}
        </Text>
      ) : null}

      <Card className="gap-2 border-border bg-card p-3">
        <HStack space="sm" className="items-center gap-2">
          <Box className="flex-1">
            <Input className="border-border">
              <InputField
                testID="timeline-search-input"
                value={queryInput}
                placeholder={t.timelineSearchPlaceholder}
                onChangeText={setQueryInput}
                onSubmitEditing={handleSearch}
              />
            </Input>
          </Box>
          <Button
            testID="timeline-search-button"
            size="sm"
            onPress={handleSearch}
            style={styles.action}
          >
            <ButtonText>{t.timelineSearchButton}</ButtonText>
          </Button>
        </HStack>

        {view.allTags.length > 0 ? (
          <HStack space="sm" className="flex-wrap gap-2">
            <Button
              testID="timeline-tag-filter-all"
              variant={activeTag === null ? 'default' : 'outline'}
              size="sm"
              onPress={() => setActiveTag(null)}
              style={styles.filterButton}
            >
              <ButtonText>{t.timelineFilterAll}</ButtonText>
            </Button>
            {view.allTags.map((tag) => (
              <Button
                key={tag}
                testID={`timeline-tag-filter-${tag}`}
                variant={activeTag === tag ? 'default' : 'outline'}
                size="sm"
                onPress={() => setActiveTag(tag)}
                style={styles.filterButton}
              >
                <ButtonText>{tag}</ButtonText>
              </Button>
            ))}
          </HStack>
        ) : null}
      </Card>

      <Card className="gap-2 border-border bg-card p-3">
        <Text bold className="text-foreground" style={isUrdu ? styles.urduHeading : undefined}>
          {editingId ? `${t.timelineManualHeading} — ${t.timelineEdit}` : t.timelineManualHeading}
        </Text>
        <Text size="xs" className="text-muted-foreground">
          {t.timelineManualTitleLabel}
        </Text>
        <Input className="border-border">
          <InputField
            testID="timeline-manual-title-input"
            value={form.title}
            onChangeText={(value: string) => setForm((current) => ({ ...current, title: value }))}
          />
        </Input>
        <Text size="xs" className="text-muted-foreground">
          {t.timelineManualDescriptionLabel}
        </Text>
        <Textarea>
          <TextareaInput
            testID="timeline-manual-description-input"
            value={form.description}
            onChangeText={(value: string) =>
              setForm((current) => ({ ...current, description: value }))
            }
          />
        </Textarea>
        <Text size="xs" className="text-muted-foreground">
          {t.timelineManualDateLabel}
        </Text>
        <Input className="border-border">
          <InputField
            testID="timeline-manual-date-input"
            value={form.eventDate}
            placeholder="YYYY-MM-DD"
            onChangeText={(value: string) => setForm((current) => ({ ...current, eventDate: value }))}
          />
        </Input>
        <Text size="xs" className="text-muted-foreground">
          {t.timelineManualDateHint}
        </Text>
        <HStack space="sm" className="gap-2">
          <Button
            testID="timeline-save-event"
            size="sm"
            isDisabled={busy}
            disabled={busy}
            onPress={() => {
              void handleSaveEvent();
            }}
            style={styles.action}
          >
            <ButtonText>{editingId ? t.timelineSaveEvent : t.timelineAddEvent}</ButtonText>
          </Button>
          {editingId ? (
            <Button
              testID="timeline-cancel-edit"
              variant="outline"
              size="sm"
              onPress={cancelEdit}
              style={styles.action}
            >
              <ButtonText>{t.timelineCancel}</ButtonText>
            </Button>
          ) : null}
        </HStack>
      </Card>

      {loading ? (
        <Text size="sm" className="text-muted-foreground">
          {t.timelineTitle}…
        </Text>
      ) : view.filteredCount === 0 ? (
        <Text testID="timeline-empty" className="text-muted-foreground">
          {t.timelineEmpty}
        </Text>
      ) : (
        <VStack space="sm" className="gap-3">
          {view.dated.length > 0 ? (
            <Text testID="timeline-dated-heading" bold className="text-foreground">
              {`${t.timelineDatedHeading} (${view.dated.length})`}
            </Text>
          ) : null}
          {view.dated.map(renderEvent)}

          {view.undated.length > 0 ? (
            <Text testID="timeline-undated-heading" bold className="text-foreground">
              {`${t.timelineUndatedHeading} (${view.undated.length})`}
            </Text>
          ) : null}
          {view.undated.map(renderEvent)}
        </VStack>
      )}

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
  filterButton: {
    minHeight: 48,
  },
  tinyButton: {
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
