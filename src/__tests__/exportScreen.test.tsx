import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { GluestackUIProvider } from '../components/ui/gluestack-ui-provider';
import { createDefaultCaseRecord } from '../schemas/case';
import type { ArtifactDraft } from '../schemas/intake';
import { ExportScreen } from '../screens/ExportScreen';
import { useCaseStore } from '../store/caseStore';
import { useConsentStore } from '../store/consentStore';
import { useIntakeStore } from '../store/intakeStore';
import type { ExportBundleMeta } from '../services/exportService';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockCreateComplaintBundle = jest.fn<() => Promise<ExportBundleMeta>>();
const mockShareBundleFile = jest.fn<() => Promise<{ status: 'shared' | 'unavailable' | 'failed' }>>();
const mockLoadCaseIntoStore = jest.fn<
  () => Promise<{ record: ReturnType<typeof createDefaultCaseRecord>; vaultAvailable: boolean }>
>();
const mockRequestOtsAnchor = jest.fn<
  (input: { digestHex: string; optedIn: boolean; now?: string }) => Promise<
    | {
        status: 'created';
        digestHex: string;
        calendarUrl: string;
        createdAt: string;
        proofSizeBytes: number;
        proofBase64: string;
      }
    | {
        status: 'not-created';
        digestHex: string;
        calendarUrl: string;
        reason: 'offline' | 'unreachable';
      }
  >
>();
const mockWriteOtsProofBesideBundle = jest.fn<
  (input: { bundleUri: string; digestHex: string }) => Promise<{ proofUri: string; metadataUri: string }>
>();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
}));

jest.mock('../services/exportService', () => ({
  createComplaintBundle: () => mockCreateComplaintBundle(),
  shareBundleFile: () => mockShareBundleFile(),
}));

jest.mock('../services/caseService', () => ({
  loadCaseIntoStore: () => mockLoadCaseIntoStore(),
}));

jest.mock('../services/timelineService', () => ({
  getTimelineStore: async () => null,
}));

jest.mock('../services/vaultService', () => ({
  getVaultStore: async () => null,
  persistArtifactToVault: async () => true,
}));

jest.mock('../services/otsService', () => ({
  requestOtsAnchor: (input: { digestHex: string; optedIn: boolean; now?: string }) =>
    mockRequestOtsAnchor(input),
  writeOtsProofBesideBundle: (input: { bundleUri: string; digestHex: string }) =>
    mockWriteOtsProofBesideBundle(input),
}));

function makeArtifact(index: number): ArtifactDraft {
  return {
    id: `art_${index}`,
    sourceType: 'screenshot_photo',
    sourceMethod: 'gallery',
    fileName: `shot-${index}.png`,
    mimeType: 'image/png',
    sizeBytes: 2048,
    localUri: `file:///private/evidence/intake/shot-${index}.png`,
    importedAt: '2026-12-20T10:00:00.000Z',
    status: 'ready',
    sha256: String(index).padStart(64, 'f'),
  };
}

const sizeGuardFixture = {
  includedIds: [],
  suggestedIds: [],
  excluded: [],
  warnings: [],
  slots: 6,
  documentCount: 4,
  overSizeIds: [],
  overFileLimit: false,
  userOverrode: false,
};

function makeMeta(): ExportBundleMeta {
  return {
    uri: 'file:///private/exports/bundle/complaint-bundle.zip',
    fileName: 'complaint-bundle.zip',
    sizeBytes: 4096,
    generatedAt: '2026-12-21T12:00:00.000Z',
    manifest: {
      schemaVersion: '1.0',
      generatedAt: '2026-12-21T12:00:00.000Z',
      app: { name: 'HerShield Evidence', version: '0.1.0' },
      limits: { maxFiles: 10, maxFileBytes: 10485760, maxNarrativeChars: 3400 },
      statement: { characterCount: 0, limit: 3400 },
      documents: [
        { name: 'statement.pdf', sizeBytes: 10, sha256: 'a'.repeat(64) },
        { name: 'timeline.pdf', sizeBytes: 10, sha256: 'b'.repeat(64) },
        { name: 'evidence-index.pdf', sizeBytes: 10, sha256: 'c'.repeat(64) },
        { name: 'legal-notes.pdf', sizeBytes: 10, sha256: 'd'.repeat(64) },
      ],
      items: [
        {
          id: 'art_1',
          fileName: 'shot-1.png',
          sourceType: 'screenshot_photo',
          mimeType: 'image/png',
          sizeBytes: 2048,
          privacyTier: 'T1',
          quality: null,
          qualityReason: null,
          eventTime: null,
          description: '',
          included: false,
        },
      ],
      excluded: [{ id: 'art_2', fileName: 'big.pdf', reason: 'over-10mb' }],
    },
    files: {},
    sizeGuard: sizeGuardFixture,
    bundle: {
      zipBytes: new Uint8Array(),
      files: {},
      manifest: {
        schemaVersion: '1.0',
        generatedAt: '2026-12-21T12:00:00.000Z',
        app: { name: 'HerShield Evidence', version: '0.1.0' },
        limits: { maxFiles: 10, maxFileBytes: 10485760, maxNarrativeChars: 3400 },
        statement: { characterCount: 0, limit: 3400 },
        documents: [],
        items: [],
        excluded: [],
      },
      hashesText: '',
      verifyHtml: '',
      sizeGuard: sizeGuardFixture,
    },
  };
}

describe('ExportScreen', () => {
  beforeEach(() => {
    useConsentStore.getState().reset();
    useIntakeStore.getState().clear();
    useCaseStore.getState().reset();
    mockCreateComplaintBundle.mockReset();
    mockShareBundleFile.mockReset();
    mockRequestOtsAnchor.mockReset();
    mockWriteOtsProofBesideBundle.mockReset();
    mockLoadCaseIntoStore.mockReset();
    mockLoadCaseIntoStore.mockImplementation(async () => ({
      record: useCaseStore.getState().caseRecord,
      vaultAvailable: true,
    }));
    mockCreateComplaintBundle.mockResolvedValue(makeMeta());
    mockShareBundleFile.mockResolvedValue({ status: 'shared' });
  });

  it('shows the bundle checklist, generates, reports exclusions and shares', async () => {
    useCaseStore
      .getState()
      .setCaseRecord({
        ...createDefaultCaseRecord('2026-12-20T10:00:00.000Z'),
        name: 'Instagram case',
        statement: 'My statement',
      });
    useIntakeStore.getState().addItem(makeArtifact(1));

    await render(
      <GluestackUIProvider mode="light">
        <ExportScreen />
      </GluestackUIProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('export-generate')).toBeOnTheScreen());
    expect(screen.getByTestId('export-case-name')).toHaveTextContent('Case: Instagram case');
    expect(screen.getByTestId('export-statement-length')).toHaveTextContent(
      'Statement length: 12 / 3400',
    );
    expect(screen.getByTestId('export-evidence-count')).toHaveTextContent('Saved evidence items: 1');

    await fireEvent.press(screen.getByTestId('export-generate'));
    await waitFor(() => expect(screen.getByTestId('export-result')).toBeOnTheScreen());
    expect(screen.getByTestId('export-file-name')).toHaveTextContent('complaint-bundle.zip');
    expect(screen.getByTestId('export-included-count')).toHaveTextContent('Included files: 4');
    expect(screen.getByTestId('export-excluded-art_2')).toHaveTextContent(
      'big.pdf: Larger than 10 MB, so it cannot be included.',
    );

    await fireEvent.press(screen.getByTestId('export-share'));
    await waitFor(() =>
      expect(screen.getByTestId('export-notice')).toHaveTextContent(
        'Share sheet opened. The bundle stays saved on this phone.',
      ),
    );
    expect(mockShareBundleFile).toHaveBeenCalledTimes(1);
  });

  it('warns at the file limit, suggests keeps and lets the user drop an item', async () => {
    for (let index = 1; index <= 8; index += 1) {
      const item = makeArtifact(index);
      useIntakeStore.getState().addItem({
        ...item,
        sourceType: index <= 6 ? 'chat_export' : 'screenshot_photo',
        mimeType: 'text/plain',
        fileName: `file-${index}.txt`,
        sha256: String(index).padStart(64, 'a'),
        privacyTier: 'T4',
        quality: index % 2 === 0 ? 'high' : 'low',
      });
    }

    await render(
      <GluestackUIProvider mode="light">
        <ExportScreen />
      </GluestackUIProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('export-size-guard')).toBeOnTheScreen());
    expect(screen.getByTestId('export-size-slots')).toHaveTextContent(/6 \/ 6$/);
    expect(screen.getByTestId('export-guard-warning-over-file-limit')).toHaveTextContent(
      /^More than 10 files would be submitted\./, 
    );

    await fireEvent.press(screen.getByTestId('export-guard-toggle-art_1'));
    expect(screen.getByTestId('export-size-slots')).toHaveTextContent(/5 \/ 6$/);
    expect(screen.getByTestId('export-guard-warning-choice')).toBeOnTheScreen();
  });

  it('changes privacy tiers, requires explicit T4 confirmation, adds redaction boxes and saves descriptions', async () => {
    useIntakeStore.getState().addItem(makeArtifact(1));
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
      const confirm = buttons?.find((button) => button.style === 'destructive');
      confirm?.onPress?.();
    });

    await render(
      <GluestackUIProvider mode="light">
        <ExportScreen />
      </GluestackUIProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('privacy-item-art_1')).toBeOnTheScreen());
    expect(screen.getByTestId('privacy-current-art_1')).toHaveTextContent('Privacy tier: T1');
    expect(screen.getByTestId('privacy-description-art_1')).toHaveTextContent(
      /^Hash \+ timestamp: SHA-256 and recorded date in the manifest\./,
    );

    await fireEvent.press(screen.getByTestId('privacy-tier-art_1-T0'));
    await waitFor(() =>
      expect(screen.getByTestId('privacy-current-art_1')).toHaveTextContent('Privacy tier: T0'),
    );
    expect(useIntakeStore.getState().items[0]?.privacyTier).toBe('T0');

    await fireEvent.press(screen.getByTestId('privacy-tier-art_1-T4'));
    expect(alertSpy).toHaveBeenCalledWith(
      'Include the full original?',
      expect.stringContaining('T4 includes the complete file'),
      expect.any(Array),
    );
    await waitFor(() =>
      expect(screen.getByTestId('privacy-current-art_1')).toHaveTextContent('Privacy tier: T4'),
    );
    expect(useIntakeStore.getState().items[0]?.privacyTier).toBe('T4');

    await fireEvent.press(screen.getByTestId('privacy-tier-art_1-T2'));
    await waitFor(() => expect(screen.getByTestId('privacy-redaction-art_1')).toBeOnTheScreen());
    expect(screen.getByTestId('privacy-redaction-needed-art_1')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('privacy-add-box-art_1'));
    await waitFor(() => expect(screen.getByTestId('privacy-preview-art_1')).toBeOnTheScreen());
    expect(screen.getByTestId('privacy-box-overlay-art_1-0')).toBeOnTheScreen();
    expect(useIntakeStore.getState().items[0]?.redactionBoxes).toEqual([
      { x: 0.1, y: 0.1, width: 0.8, height: 0.2 },
    ]);

    await fireEvent.changeText(screen.getByTestId('privacy-box-art_1-0-x'), '25');
    await waitFor(() =>
      expect(useIntakeStore.getState().items[0]?.redactionBoxes?.[0]?.x).toBe(0.25),
    );
    await fireEvent.changeText(screen.getByTestId('privacy-box-art_1-0-width'), '150');
    await waitFor(() =>
      expect(useIntakeStore.getState().items[0]?.redactionBoxes?.[0]?.width).toBeCloseTo(0.75),
    );

    await fireEvent.changeText(
      screen.getByTestId('privacy-item-description-art_1'),
      'Screenshot of messages',
    );
    expect(useIntakeStore.getState().items[0]?.description).toBe('Screenshot of messages');
    await fireEvent(screen.getByTestId('privacy-item-description-art_1'), 'blur');

    await fireEvent.press(screen.getByTestId('privacy-remove-box-art_1-0'));
    expect(useIntakeStore.getState().items[0]?.redactionBoxes).toEqual([]);
    alertSpy.mockRestore();
  });

  it('leaves the optional timestamp anchor off by default', async () => {
    await render(
      <GluestackUIProvider mode="light">
        <ExportScreen />
      </GluestackUIProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('export-ots-toggle')).toBeOnTheScreen());
    expect(screen.getByTestId('export-ots-toggle')).toHaveTextContent(/^☐ /);
    await fireEvent.press(screen.getByTestId('export-generate'));
    await waitFor(() => expect(screen.getByTestId('export-result')).toBeOnTheScreen());
    expect(mockRequestOtsAnchor).not.toHaveBeenCalled();
  });

  it('shows timestamp proof status after opt-in and handles offline failure honestly', async () => {
    mockRequestOtsAnchor.mockResolvedValueOnce({
      status: 'created',
      digestHex: 'a'.repeat(64),
      calendarUrl: 'https://a.pool.opentimestamps.org',
      createdAt: '2026-12-21T12:00:00.000Z',
      proofSizeBytes: 4,
      proofBase64: 'AQIDBA==',
    });
    mockWriteOtsProofBesideBundle.mockResolvedValueOnce({
      proofUri: 'file:///private/exports/bundle/complaint-bundle.zip.ots',
      metadataUri: 'file:///private/exports/bundle/complaint-bundle.zip.anchor.json',
    });

    await render(
      <GluestackUIProvider mode="light">
        <ExportScreen />
      </GluestackUIProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('export-ots-toggle')).toBeOnTheScreen());
    await fireEvent.press(screen.getByTestId('export-ots-toggle'));
    expect(screen.getByTestId('export-ots-toggle')).toHaveTextContent(/^☑ /);
    await fireEvent.press(screen.getByTestId('export-generate'));

    await waitFor(() => expect(mockRequestOtsAnchor).toHaveBeenCalledTimes(1));
    expect(mockRequestOtsAnchor).toHaveBeenCalledWith({
      digestHex: expect.stringMatching(/^[0-9a-f]{64}$/),
      optedIn: true,
      now: '2026-12-21T12:00:00.000Z',
    });
    await waitFor(() =>
      expect(screen.getByTestId('export-ots-status-text')).toHaveTextContent(
        'Timestamp proof created and saved beside the bundle.',
      ),
    );
    expect(screen.getByTestId('export-ots-proof')).toHaveTextContent(
      /complaint-bundle\.zip\.ots$/, 
    );

    mockRequestOtsAnchor.mockResolvedValueOnce({
      status: 'not-created',
      digestHex: 'b'.repeat(64),
      calendarUrl: 'https://a.pool.opentimestamps.org',
      reason: 'offline',
    });
    await fireEvent.press(screen.getByTestId('export-generate'));
    await waitFor(() =>
      expect(screen.getByTestId('export-ots-reason')).toHaveTextContent(
        'No internet connection. Nothing was sent and the anchor was not created.',
      ),
    );
    expect(screen.getByTestId('export-ots-status-text')).toHaveTextContent(
      'Timestamp proof was not created.',
    );
  });

  it('handles share unavailable without removing the bundle', async () => {
    mockShareBundleFile.mockResolvedValue({ status: 'unavailable' });
    await render(
      <GluestackUIProvider mode="light">
        <ExportScreen />
      </GluestackUIProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('export-generate')).toBeOnTheScreen());
    await fireEvent.press(screen.getByTestId('export-generate'));
    await waitFor(() => expect(screen.getByTestId('export-share')).toBeOnTheScreen());
    await fireEvent.press(screen.getByTestId('export-share'));
    await waitFor(() =>
      expect(screen.getByTestId('export-notice')).toHaveTextContent(
        'Sharing is not available in this build. The bundle is still saved on this phone.',
      ),
    );
    expect(screen.getByTestId('export-result')).toBeOnTheScreen();
  });
});
