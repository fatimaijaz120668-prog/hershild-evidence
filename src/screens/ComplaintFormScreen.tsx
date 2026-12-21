import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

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
  CASE_NAME_MAX_CHARS,
  STATEMENT_MAX_CHARS,
  buildStatementFromAnswers,
  countAnsweredQuestions,
  validateComplaintForm,
  type CaseRecord,
  type ComplaintFormErrors,
  type ComplaintFormFieldName,
} from '../schemas/case';
import {
  loadCaseIntoStore,
  saveCaseDraft,
  withDraftUpdates,
} from '../services/caseService';
import { useCaseStore } from '../store/caseStore';
import { useConsentStore } from '../store/consentStore';
import { colors, spacing } from '../theme/tokens';

type FieldKey = 'name' | ComplaintFormFieldName | 'statement';

export function ComplaintFormScreen() {
  const router = useRouter();
  const language = useConsentStore((state) => state.language);
  const t = strings[language];
  const isUrdu = language === 'ur';
  const record = useCaseStore((state) => state.caseRecord);
  const [vaultAvailable, setVaultAvailable] = useState(true);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<ComplaintFormErrors>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [sessionNote, setSessionNote] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    const load = async () => {
      const result = await loadCaseIntoStore();
      if (!mounted.current) return;
      setVaultAvailable(result.vaultAvailable);
      setSessionNote(!result.vaultAvailable);
      setLoading(false);
    };
    void load();
    return () => {
      mounted.current = false;
      const current = useCaseStore.getState().caseRecord;
      if (current.name.trim()) {
        void saveCaseDraft(current);
      }
    };
  }, []);

  const answered = useMemo(
    () => countAnsweredQuestions(record.answers),
    [record.answers],
  );

  const updateRecord = (
    updates: Partial<Pick<CaseRecord, 'name' | 'statement' | 'answers'>>,
    clearField?: FieldKey,
  ) => {
    const next = withDraftUpdates(record, updates);
    useCaseStore.getState().setCaseRecord(next);
    setNotice(null);
    if (clearField) {
      setErrors((current) => {
        if (!current[clearField]) return current;
        const nextErrors = { ...current };
        delete nextErrors[clearField];
        return nextErrors;
      });
    }
  };

  const updateAnswer = (field: ComplaintFormFieldName, value: string) => {
    updateRecord({ answers: { ...record.answers, [field]: value } }, field);
  };

  const errorFor = (field: FieldKey): string | null => {
    const code = errors[field];
    return code ? t.complaintErrors[code] : null;
  };

  const handleBlur = (field: FieldKey) => {
    const current = useCaseStore.getState().caseRecord;
    const all = validateComplaintForm(current);
    setErrors((previous) => {
      const next = { ...previous };
      if (all[field]) {
        next[field] = all[field];
      } else {
        delete next[field];
      }
      return next;
    });
    if (current.name.trim()) {
      void saveCaseDraft(current);
    }
  };

  const handleGenerate = () => {
    const current = useCaseStore.getState().caseRecord;
    const nextErrors = validateComplaintForm(current);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setNotice(null);
      return;
    }
    const statement = buildStatementFromAnswers(current.answers, language);
    updateRecord({ statement }, 'statement');
  };

  const handleSave = async () => {
    if (busy) return;
    setBusy(true);
    const current = useCaseStore.getState().caseRecord;
    const allErrors = validateComplaintForm(current);
    if (allErrors.name) {
      setErrors((previous) => ({ ...previous, name: allErrors.name }));
      setBusy(false);
      return;
    }
    const result = await saveCaseDraft(current);
    if (!result.record) {
      setErrors((previous) => ({ ...previous, name: 'name_required' }));
      setBusy(false);
      return;
    }
    setErrors({});
    setNotice(
      result.persisted ? t.caseSavedNotice : t.caseSavedLocalNotice,
    );
    setBusy(false);
  };

  const renderError = (field: FieldKey) => {
    const message = errorFor(field);
    if (!message) return null;
    return (
      <Text
        testID={`complaint-error-${field}`}
        size="xs"
        className="text-destructive"
        accessibilityLiveRegion="polite"
      >
        {message}
      </Text>
    );
  };

  const fieldLabel = (label: string) => (
    <Text size="sm" className="text-foreground" style={isUrdu ? styles.urduBody : undefined}>
      {label}
    </Text>
  );

  return (
    <ScrollView
      className="flex-1 bg-background"
      style={styles.screen}
      contentContainerStyle={styles.content}
      accessibilityLabel={t.caseTitle}
      testID="complaint-screen"
    >
      <HStack className="items-center justify-between gap-2">
        <Text
          testID="complaint-title"
          size="2xl"
          bold
          className="text-foreground"
          style={isUrdu ? styles.urduTitle : undefined}
        >
          {t.caseTitle}
        </Text>
        <Button
          testID="complaint-back-home"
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
        {t.caseIntro}
      </Text>

      {sessionNote || !vaultAvailable ? (
        <Text testID="complaint-session-note" size="xs" className="text-warning">
          {t.caseSessionNote}
        </Text>
      ) : null}

      {notice ? (
        <Text
          testID="complaint-notice"
          size="sm"
          className="text-success"
          accessibilityLiveRegion="polite"
        >
          {notice}
        </Text>
      ) : null}

      {loading ? (
        <Text size="sm" className="text-muted-foreground">
          {t.caseTitle}…
        </Text>
      ) : (
        <>
          <Card className="gap-2 border-border bg-card p-3">
            {fieldLabel(t.caseNameLabel)}
            <Input className="border-border">
              <InputField
                testID="complaint-name-input"
                value={record.name}
                maxLength={CASE_NAME_MAX_CHARS}
                accessibilityLabel={t.caseNameLabel}
                onChangeText={(value: string) => updateRecord({ name: value }, 'name')}
                onBlur={() => handleBlur('name')}
              />
            </Input>
            {renderError('name')}
          </Card>

          <Card className="gap-3 border-border bg-card p-3">
            <HStack className="items-center justify-between gap-2">
              <Text bold className="text-foreground" style={isUrdu ? styles.urduHeading : undefined}>
                {t.caseFormHeading}
              </Text>
              <Text testID="complaint-progress" size="xs" className="text-primary">
                {`${t.caseProgressPrefix}: ${answered} / 6`}
              </Text>
            </HStack>

            <VStack space="sm" className="gap-2">
              {fieldLabel(t.caseWhoLabel)}
              <Input className="border-border">
                <InputField
                  testID="complaint-who-input"
                  value={record.answers.whoContacted}
                  maxLength={300}
                  accessibilityLabel={t.caseWhoLabel}
                  onChangeText={(value: string) => updateAnswer('whoContacted', value)}
                  onBlur={() => handleBlur('whoContacted')}
                />
              </Input>
              {renderError('whoContacted')}

              {fieldLabel(t.casePlatformLabel)}
              <Input className="border-border">
                <InputField
                  testID="complaint-platform-input"
                  value={record.answers.platform}
                  maxLength={200}
                  accessibilityLabel={t.casePlatformLabel}
                  onChangeText={(value: string) => updateAnswer('platform', value)}
                  onBlur={() => handleBlur('platform')}
                />
              </Input>
              {renderError('platform')}

              {fieldLabel(t.caseWhenLabel)}
              <Input className="border-border">
                <InputField
                  testID="complaint-when-input"
                  value={record.answers.whenStarted}
                  maxLength={200}
                  accessibilityLabel={t.caseWhenLabel}
                  onChangeText={(value: string) => updateAnswer('whenStarted', value)}
                  onBlur={() => handleBlur('whenStarted')}
                />
              </Input>
              {renderError('whenStarted')}

              {fieldLabel(t.caseSaidLabel)}
              <Textarea>
                <TextareaInput
                  testID="complaint-said-input"
                  value={record.answers.whatWasSaid}
                  maxLength={2000}
                  accessibilityLabel={t.caseSaidLabel}
                  onChangeText={(value: string) => updateAnswer('whatWasSaid', value)}
                  onBlur={() => handleBlur('whatWasSaid')}
                />
              </Textarea>
              {renderError('whatWasSaid')}

              {fieldLabel(t.caseWantLabel)}
              <Textarea>
                <TextareaInput
                  testID="complaint-want-input"
                  value={record.answers.whatTheyWant}
                  maxLength={1000}
                  accessibilityLabel={t.caseWantLabel}
                  onChangeText={(value: string) => updateAnswer('whatTheyWant', value)}
                  onBlur={() => handleBlur('whatTheyWant')}
                />
              </Textarea>
              {renderError('whatTheyWant')}

              {fieldLabel(t.caseSavedLabel)}
              <Textarea>
                <TextareaInput
                  testID="complaint-saved-input"
                  value={record.answers.whatSaved}
                  maxLength={1000}
                  accessibilityLabel={t.caseSavedLabel}
                  onChangeText={(value: string) => updateAnswer('whatSaved', value)}
                  onBlur={() => handleBlur('whatSaved')}
                />
              </Textarea>
              {renderError('whatSaved')}
            </VStack>

            <Button
              testID="complaint-generate"
              accessibilityLabel={t.caseGenerate}
              isDisabled={busy}
              disabled={busy}
              onPress={handleGenerate}
              style={styles.action}
            >
              <ButtonText>{t.caseGenerate}</ButtonText>
            </Button>
          </Card>

          <Card className="gap-2 border-border bg-card p-3">
            <Text bold className="text-foreground" style={isUrdu ? styles.urduHeading : undefined}>
              {t.caseStatementHeading}
            </Text>
            <Text size="xs" className="text-muted-foreground" style={isUrdu ? styles.urduBody : undefined}>
              {t.caseStatementHint}
            </Text>
            <Textarea>
              <TextareaInput
                testID="complaint-statement-input"
                value={record.statement}
                maxLength={STATEMENT_MAX_CHARS}
                accessibilityLabel={t.caseStatementHeading}
                onChangeText={(value: string) => updateRecord({ statement: value }, 'statement')}
                onBlur={() => handleBlur('statement')}
              />
            </Textarea>
            <Text testID="complaint-counter" size="xs" className="text-muted-foreground">
              {`${t.caseCounterPrefix}: ${record.statement.length} / ${STATEMENT_MAX_CHARS}`}
            </Text>
            {renderError('statement')}
            <Box className="gap-2">
              <Button
                testID="complaint-save"
                accessibilityLabel={t.caseSaveDraft}
                isDisabled={busy}
                disabled={busy}
                onPress={() => {
                  void handleSave();
                }}
                style={styles.action}
              >
                <ButtonText>{t.caseSaveDraft}</ButtonText>
              </Button>
            </Box>
          </Card>
        </>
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
