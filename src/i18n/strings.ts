import type { ComplaintFormErrorCode } from '../schemas/case';
import type { Language } from '../schemas/consent';
import type { PrivacyTier } from '../schemas/privacy';

export type IntakeMessageCode =
  | 'permission_denied'
  | 'picker_failed'
  | 'empty_file'
  | 'too_large'
  | 'too_many_files'
  | 'unsupported_type'
  | 'copy_failed'
  | 'hash_failed'
  | 'generic';

export interface AppStrings {
  title: string;
  tagline: string;
  consentHeading: string;
  consentIntro: string;
  notLegalAdvice: string;
  notPolice: string;
  startOffline: string;
  languageToggle: string;
  helplinesHeading: string;
  errorSave: string;
  offlineBadge: string;
  homeTitle: string;
  homeSubtitle: string;
  homeAddEvidence: string;
  homeSavedCountPrefix: string;
  homeEmptyHint: string;
  addEvidenceTitle: string;
  addEvidenceIntro: string;
  addEvidencePrivateNote: string;
  savedCountPrefix: string;
  addEvidenceLimits: string;
  addEvidenceEmpty: string;
  backHome: string;
  takePhoto: string;
  choosePhoto: string;
  pathScreenshotPhoto: string;
  pathChatExport: string;
  pathChatExportHint: string;
  importChatExport: string;
  pathLink: string;
  pathAudio: string;
  pathVideo: string;
  pathDocument: string;
  pathDocumentHint: string;
  chooseDocument: string;
  pathManualNote: string;
  pathPlanned: string;
  pathLinkHint: string;
  pathLinkPlaceholder: string;
  pathLinkSave: string;
  pathManualHint: string;
  pathManualPlaceholder: string;
  pathManualSave: string;
  pathAudioHint: string;
  pathAudioPick: string;
  pathVideoHint: string;
  pathVideoPick: string;
  pathEmptyText: string;
  qualityPrefix: string;
  qualityLabels: Record<'low' | 'medium' | 'high', string>;
  remove: string;
  removeTitle: string;
  removeConfirmBody: string;
  cancel: string;
  addedNoticePrefix: string;
  shareSheetTitle: string;
  shareSheetTextUnsupported: string;
  shareSheetUnsupportedFiles: string;
  duplicateNotice: string;
  fingerprintPrefix: string;
  homeOpenTimeline: string;
  homeOpenCase: string;
  homeOpenExport: string;
  homeOpenPrivacy: string;
  homeLoadDemo: string;
  homeDemoConfirmTitle: string;
  homeDemoConfirmBody: string;
  homeDemoDoneTitle: string;
  homeDemoDoneBody: string;
  safetyHeading: string;
  safetyIntro: string;
  safetyRoleEmergency: string;
  safetyRoleCounselling: string;
  safetyRoleReporting: string;
  safetyDisclaimer: string;
  safetyHelplineLabels: Record<string, string>;
  privacyTitle: string;
  privacyIntro: string;
  privacySafetyHeading: string;
  privacyDeleteHeading: string;
  privacyDeleteItem: string;
  privacyDeleteItemConfirmTitle: string;
  privacyDeleteItemConfirmBody: string;
  privacyDeleteConfirmButton: string;
  privacyDeleteCase: string;
  privacyDeleteCaseConfirmTitle: string;
  privacyDeleteCaseConfirmBody: string;
  privacyDeleteAll: string;
  privacyDeleteAllConfirmTitle: string;
  privacyDeleteAllConfirmBody: string;
  privacyDeleteAllButton: string;
  privacyDeleteNotice: string;
  privacyCaseDeletedNotice: string;
  privacyAllDeletedNotice: string;
  privacyAuditHeading: string;
  privacyAuditEmpty: string;
  privacyAuditSessionNote: string;
  privacyAuditActions: Record<string, string>;
  privacyDuplicateHeading: string;
  privacyDuplicateNone: string;
  privacyDuplicateLine: string;
  privacyVaultSessionNote: string;
  privacyBackHome: string;
  duplicateLinkedNotice: string;
  exportTitle: string;
  exportIntro: string;
  exportCaseLabel: string;
  exportStatementLabel: string;
  exportChecklistHeading: string;
  exportPdfList: string;
  exportEvidenceCountPrefix: string;
  exportGenerate: string;
  exportGenerating: string;
  exportReadyTitle: string;
  exportSizeLabel: string;
  exportIncludedLabel: string;
  exportExcludedHeading: string;
  exportNoExcluded: string;
  exportSizeGuardHeading: string;
  exportSizeSlotsPrefix: string;
  exportSizeOverFileWarning: string;
  exportSizeTooLargeWarning: string;
  exportSizeLeftOutWarning: string;
  exportSuggestionNote: string;
  exportKeepItem: string;
  exportDropItem: string;
  exportKeptPrefix: string;
  exportDropConfirmTitle: string;
  exportDropConfirmBody: string;
  privacySectionHeading: string;
  privacyTierPrefix: string;
  privacyTierDescriptions: Record<PrivacyTier, string>;
  privacyIntimateNote: string;
  privacyT4ConfirmTitle: string;
  privacyT4ConfirmBody: string;
  privacyT4ConfirmButton: string;
  privacyRedactionHeading: string;
  privacyRedactionHint: string;
  privacyRedactionPngOnly: string;
  privacyRedactionNeeded: string;
  privacyAddBox: string;
  privacyRemoveBox: string;
  privacyBoxPrefix: string;
  privacyBoxX: string;
  privacyBoxY: string;
  privacyBoxW: string;
  privacyBoxH: string;
  privacyDescriptionLabel: string;
  privacyT3Note: string;
  privacyKeysHeading: string;
  privacyKeyExpiresPrefix: string;
  privacyKeyBase64Prefix: string;
  privacyKeyLocalNote: string;
  otsHeading: string;
  otsOptInLabel: string;
  otsOptInHint: string;
  otsCreatedStatus: string;
  otsNotCreatedStatus: string;
  otsDigestPrefix: string;
  otsProofSavedPrefix: string;
  otsReasons: Record<string, string>;
  otsReasonUnknown: string;
  exportShare: string;
  exportSharedNotice: string;
  exportShareUnavailable: string;
  exportShareFailed: string;
  exportKeepLocalNote: string;
  exportError: string;
  exportSessionNote: string;
  exportReasons: Record<string, string>;
  exportReasonUnknown: string;
  caseTitle: string;
  caseIntro: string;
  caseNameLabel: string;
  caseFormHeading: string;
  caseWhoLabel: string;
  casePlatformLabel: string;
  caseWhenLabel: string;
  caseSaidLabel: string;
  caseWantLabel: string;
  caseSavedLabel: string;
  caseProgressPrefix: string;
  caseGenerate: string;
  caseSaveDraft: string;
  caseSavedNotice: string;
  caseSavedLocalNotice: string;
  caseSessionNote: string;
  caseStatementHeading: string;
  caseStatementHint: string;
  caseCounterPrefix: string;
  complaintErrors: Record<ComplaintFormErrorCode, string>;
  timelineTitle: string;
  timelineIntro: string;
  timelineEmpty: string;
  timelineDatedHeading: string;
  timelineUndatedHeading: string;
  timelineSearchPlaceholder: string;
  timelineSearchButton: string;
  timelineFilterAll: string;
  timelineManualHeading: string;
  timelineManualTitleLabel: string;
  timelineManualDescriptionLabel: string;
  timelineManualDateLabel: string;
  timelineManualDateHint: string;
  timelineAddEvent: string;
  timelineSaveEvent: string;
  timelineCancel: string;
  timelineEdit: string;
  timelineDelete: string;
  timelineDeleteConfirmTitle: string;
  timelineDeleteConfirmBody: string;
  timelineTagPlaceholder: string;
  timelineTagAdd: string;
  timelineTagRemoveLabel: string;
  timelineManualBadge: string;
  timelineInvalidTitle: string;
  timelineInvalidDate: string;
  timelineInvalidTag: string;
  timelineEventAdded: string;
  timelineEventUpdated: string;
  timelineEventDeleted: string;
  timelineLoadError: string;
  timelineSessionNote: string;
  insightWhatsApp: string;
  insightWhatsAppRange: string;
  insightPdfText: string;
  insightPdfNoText: string;
  insightImage: string;
  insightImageDated: string;
  intakeErrors: Record<IntakeMessageCode, string>;
}

export const strings: Record<Language, AppStrings> = {
  en: {
    title: 'HerShield Evidence',
    tagline: 'Your evidence. Your phone. Your next step.',
    consentHeading: 'Before you start',
    consentIntro:
      'HerShield Evidence works fully offline on your phone. Nothing is uploaded, no account is needed, and your original files are never changed.',
    notLegalAdvice: 'I understand this app does not give legal advice.',
    notPolice:
      'I understand this app is not the police and does not file a complaint or guarantee safety.',
    startOffline: 'Start offline',
    languageToggle: 'اردو',
    helplinesHeading: 'Helplines',
    errorSave: 'Both acknowledgements are required before you start.',
    offlineBadge: 'Offline • Private • No account',
    homeTitle: 'Your evidence',
    homeSubtitle: 'Review what is saved privately on this phone and add new evidence.',
    homeAddEvidence: 'Add evidence',
    homeSavedCountPrefix: 'Saved privately',
    homeEmptyHint: 'No evidence items saved yet. Add your first item.',
    addEvidenceTitle: 'Add evidence',
    addEvidenceIntro:
      'Choose screenshots, photos, chat exports or documents to copy into private storage on this phone. Original files are not changed.',
    addEvidencePrivateNote:
      'Selected files are copied only into this app’s private storage on this phone. Hashing and encryption arrive in later steps.',
    savedCountPrefix: 'Saved files',
    addEvidenceLimits: 'Limit: 10 files, up to 10 MB each.',
    addEvidenceEmpty: 'No files added yet.',
    backHome: 'Back to home',
    takePhoto: 'Take photo',
    choosePhoto: 'Choose screenshot or photo',
    pathScreenshotPhoto: 'Screenshot or photo',
    pathChatExport: 'Chat export',
    pathChatExportHint: 'WhatsApp or other chat export as .txt or .zip',
    importChatExport: 'Choose chat export',
    pathLink: 'Link or profile',
    pathAudio: 'Audio note or recording',
    pathVideo: 'Video',
    pathDocument: 'Document, PDF or scan',
    pathDocumentHint: 'Choose a PDF file',
    chooseDocument: 'Choose PDF',
    pathManualNote: 'Manual note',
    pathPlanned: 'Planned for a later step',
    pathLinkHint:
      'Save a link, username or short text note. It is stored as a text file on this phone.',
    pathLinkPlaceholder: 'Paste a link or write a profile name',
    pathLinkSave: 'Save link or profile',
    pathManualHint: 'Write your own note about what happened. It is not original proof, but it adds context.',
    pathManualPlaceholder: 'Write your note here',
    pathManualSave: 'Save manual note',
    pathAudioHint: 'Choose an audio file (up to 10 MB). Recording from the microphone is not enabled.',
    pathAudioPick: 'Choose audio file',
    pathVideoHint: 'Choose a video file (up to 10 MB). Recording is not enabled.',
    pathVideoPick: 'Choose video file',
    pathEmptyText: 'Write something before saving.',
    qualityPrefix: 'Quality',
    qualityLabels: {
      low: 'Low',
      medium: 'Medium',
      high: 'High',
    },
    remove: 'Remove',
    removeTitle: 'Remove item?',
    removeConfirmBody: 'This deletes the private copy of "{name}".',
    cancel: 'Cancel',
    addedNoticePrefix: 'Added',
    shareSheetTitle: 'Shared to HerShield',
    shareSheetTextUnsupported:
      'Shared text or links cannot be saved yet. Use this screen to add screenshots, chat exports or PDFs.',
    shareSheetUnsupportedFiles:
      'Some shared files were skipped because their type is not supported here.',
    duplicateNotice: 'This file is already saved, so a duplicate was not added.',
    fingerprintPrefix: 'SHA-256',
    homeOpenTimeline: 'Open timeline',
    homeOpenCase: 'Complaint form',
    homeOpenExport: 'Export bundle',
    homeOpenPrivacy: 'Privacy and safety',
    homeLoadDemo: 'Load synthetic demo case',
    homeDemoConfirmTitle: 'Load synthetic demo data?',
    homeDemoConfirmBody:
      'This adds a made-up demo case, two made-up events and two made-up notes for QA. It contains no real person’s data and can be deleted on the Privacy and safety screen.',
    homeDemoDoneTitle: 'Demo data loaded',
    homeDemoDoneBody: 'Synthetic demo case added for testing.',
    safetyHeading: 'Safety cards',
    safetyIntro:
      'These numbers are offline contacts. Choose the role that fits your situation.',
    safetyRoleEmergency: 'Emergency response',
    safetyRoleCounselling: 'Counselling and support',
    safetyRoleReporting: 'Reporting channel',
    safetyDisclaimer:
      'Calling a helpline does not guarantee safety or a result. This app is not the police and does not give legal advice.',
    safetyHelplineLabels: {
      police: 'Police',
      rescue: 'Rescue',
      pcsw: 'PCSW Helpline',
      drf: 'DRF Helpline',
      nccia: 'NCCIA Helpline',
    },
    privacyTitle: 'Privacy and safety',
    privacyIntro:
      'Review safety cards, permanently delete evidence or case data, and read the local action log.',
    privacySafetyHeading: 'Helplines and what they do',
    privacyDeleteHeading: 'Delete my data',
    privacyDeleteItem: 'Delete this item',
    privacyDeleteItemConfirmTitle: 'Permanently delete this item?',
    privacyDeleteItemConfirmBody:
      'This permanently deletes the private file, derived text, search index entries, tags and timeline links for “{name}”. This cannot be undone.',
    privacyDeleteConfirmButton: 'Delete permanently',
    privacyDeleteCase: 'Delete case and statement',
    privacyDeleteCaseConfirmTitle: 'Delete the case and statement?',
    privacyDeleteCaseConfirmBody:
      'This deletes the case “{name}”, the complaint statement, the answers and manual timeline events. Saved evidence items stay until you delete them.',
    privacyDeleteAll: 'Withdraw and delete all data',
    privacyDeleteAllConfirmTitle: 'Withdraw and delete everything?',
    privacyDeleteAllConfirmBody:
      'This deletes every private evidence file, every export, the case and statement, the encrypted vault, the vault key and consent. The app returns to the start screen. This cannot be undone.',
    privacyDeleteAllButton: 'Delete all data',
    privacyDeleteNotice: 'The item and its private copy were deleted.',
    privacyCaseDeletedNotice: 'The case and statement were deleted.',
    privacyAllDeletedNotice: 'All data was deleted. Returning to the start screen.',
    privacyAuditHeading: 'Local action log',
    privacyAuditEmpty: 'No actions recorded yet.',
    privacyAuditSessionNote:
      'Vault unavailable: the action log is not saved in this build.',
    privacyAuditActions: {
      captured: 'Captured evidence',
      imported: 'Imported evidence',
      hashed: 'Hashed and saved evidence',
      exported: 'Created export bundle',
      shared: 'Opened share sheet',
      deleted: 'Deleted data',
      withdrawn: 'Withdrew and deleted all data',
      consent_saved: 'Consent accepted',
      consent_cleared: 'Consent cleared',
    },
    privacyDuplicateHeading: 'Duplicate files not added',
    privacyDuplicateNone: 'No duplicates were linked.',
    privacyDuplicateLine: 'Duplicate of saved item: {name}',
    privacyVaultSessionNote:
      'Vault unavailable: delete actions here apply only to this session and to app files.',
    privacyBackHome: 'Back to home',
    duplicateLinkedNotice: 'This file is already saved, so it was not added again. Both names are linked.',
    exportTitle: 'Export bundle',
    exportIntro:
      'Create complaint-bundle.zip on this phone with four PDFs, manifest.json, hashes.txt, offline verify.html and only the evidence files your privacy tiers allow.',
    exportCaseLabel: 'Case',
    exportStatementLabel: 'Statement length',
    exportChecklistHeading: 'Bundle contents',
    exportPdfList: 'statement.pdf, timeline.pdf, evidence-index.pdf, legal-notes.pdf',
    exportEvidenceCountPrefix: 'Saved evidence items',
    exportGenerate: 'Generate bundle',
    exportGenerating: 'Building bundle…',
    exportReadyTitle: 'Bundle ready',
    exportSizeLabel: 'Size',
    exportIncludedLabel: 'Included files',
    exportExcludedHeading: 'Not included',
    exportNoExcluded: 'Nothing was left out.',
    exportSizeGuardHeading: 'Official limit check (10 files × 10 MB)',
    exportSizeSlotsPrefix: 'Evidence slots left after the four PDFs',
    exportSizeOverFileWarning:
      'More than 10 files would be submitted. The list below shows the suggested keeps and the items left out.',
    exportSizeTooLargeWarning:
      'A file larger than 10 MB cannot be included. Choose a smaller copy or leave it in your private vault.',
    exportSizeLeftOutWarning: 'Some items are left out by your choice.',
    exportSuggestionNote:
      'Suggested order: chat exports and documents first, then higher quality, then earlier imports. You decide what to keep.',
    exportKeepItem: 'Keep in bundle',
    exportDropItem: 'Leave out',
    exportKeptPrefix: 'In bundle',
    exportDropConfirmTitle: 'Leave this item out?',
    exportDropConfirmBody:
      'This keeps the item in your private vault but leaves it out of complaint-bundle.zip.',
    privacySectionHeading: 'Privacy tier for each saved item',
    privacyTierPrefix: 'Privacy tier',
    privacyTierDescriptions: {
      T0: 'Metadata only: file name and type in the manifest. No hash, date or file.',
      T1: 'Hash + timestamp: SHA-256 and recorded date in the manifest. No file and no preview.',
      T2: 'Redacted preview: a PNG copy with your black boxes only. The original is not included.',
      T3: 'Encrypted file: AES-256-GCM copy in the bundle. The key is shared separately and expires after 7 days.',
      T4: 'Full original: the complete private copy is included. Choose this only when you intend to share it.',
    },
    privacyIntimateNote:
      'Every item, including intimate or private media, starts at T1. Never choose T4 unless you explicitly decide to share the original.',
    privacyT4ConfirmTitle: 'Include the full original?',
    privacyT4ConfirmBody:
      'T4 includes the complete file in complaint-bundle.zip. Anyone with the bundle can open it. Choose T4 only if you really intend to share this original.',
    privacyT4ConfirmButton: 'Include full original',
    privacyRedactionHeading: 'Redact the T2 preview',
    privacyRedactionHint:
      'Add a box, then set its position and size in percent. Redacted areas become black pixels before the preview is saved.',
    privacyRedactionPngOnly:
      'Only PNG images can be redacted in this version. Use a PNG screenshot or choose another tier for this file.',
    privacyRedactionNeeded: 'Add at least one redaction box before creating the bundle.',
    privacyAddBox: 'Add redaction box',
    privacyRemoveBox: 'Remove box',
    privacyBoxPrefix: 'Box',
    privacyBoxX: 'X %',
    privacyBoxY: 'Y %',
    privacyBoxW: 'Width %',
    privacyBoxH: 'Height %',
    privacyDescriptionLabel: 'Description for evidence index (optional)',
    privacyT3Note:
      'Encrypted copy with a time-limited key (7 days). The key is shown after the bundle is created and is never placed inside the ZIP.',
    privacyKeysHeading: 'T3 decryption keys (share separately)',
    privacyKeyExpiresPrefix: 'Expires',
    privacyKeyBase64Prefix: 'Key',
    privacyKeyLocalNote:
      'These keys stay only in this export result. Copy or share a key separately from the bundle before it expires.',
    otsHeading: 'Optional timestamp proof (OpenTimestamps)',
    otsOptInLabel: 'Also request an OpenTimestamps anchor for this bundle',
    otsOptInHint:
      'Off by default. When you turn this on, only the SHA-256 digest of complaint-bundle.zip is sent over HTTPS to a public OpenTimestamps calendar. No file content, no account and no payment. Without internet or if the calendar is unreachable, the anchor is marked not created.',
    otsCreatedStatus: 'Timestamp proof created and saved beside the bundle.',
    otsNotCreatedStatus: 'Timestamp proof was not created.',
    otsDigestPrefix: 'Digest sent',
    otsProofSavedPrefix: 'Proof file',
    otsReasons: {
      'opt-in-required': 'You did not turn on the optional anchor.',
      'invalid-digest': 'The bundle digest was not valid, so nothing was sent.',
      offline: 'No internet connection. Nothing was sent and the anchor was not created.',
      unreachable: 'The timestamp calendar could not be reached in time. Nothing was changed.',
      'http-error': 'The timestamp calendar returned an error. The anchor was not created.',
      'empty-proof': 'The timestamp calendar returned an empty proof, so the anchor was not created.',
    },
    otsReasonUnknown: 'The timestamp anchor could not be created.',
    exportShare: 'Share bundle',
    exportSharedNotice: 'Share sheet opened. The bundle stays saved on this phone.',
    exportShareUnavailable: 'Sharing is not available in this build. The bundle is still saved on this phone.',
    exportShareFailed: 'The share sheet could not open. The bundle is still saved on this phone.',
    exportKeepLocalNote:
      'Nothing is uploaded automatically. You decide if and where to share the bundle.',
    exportError: 'The bundle could not be created. Try again.',
    exportSessionNote: 'Vault unavailable: using this session’s evidence and timeline only.',
    exportReasons: {
      'over-10mb': 'Larger than 10 MB, so it cannot be included.',
      'over-10-file-limit': 'Left out because the bundle is at the 10-file limit.',
      'redaction-missing': 'No redacted preview was created for this item yet.',
      'redaction-unavailable-type': 'Only PNG images can be redacted in this version.',
      'redaction-failed': 'The redacted preview could not be created from this image.',
      'redacted-preview-required': 'A redacted preview is required before this item can be included.',
      'encryption-required': 'A time-limited encrypted copy is required before this item can be included.',
      'file-unavailable': 'The private copy could not be read.',
      'left-out-by-user': 'You chose not to include this item.',
    },
    exportReasonUnknown: 'This item was not included.',
    caseTitle: 'Complaint statement',
    caseIntro:
      'Answer a few simple questions to prepare your complaint. Your answers stay on this phone and you can edit them at any time.',
    caseNameLabel: 'Case name',
    caseFormHeading: 'Your answers',
    caseWhoLabel: 'Who contacted you?',
    casePlatformLabel: 'Where did it happen? (for example WhatsApp, Instagram or SMS)',
    caseWhenLabel: 'When did it start? (write “not sure” if you do not know)',
    caseSaidLabel: 'What was said or shared?',
    caseWantLabel: 'What do you want to happen next?',
    caseSavedLabel: 'What evidence have you saved so far?',
    caseProgressPrefix: 'Questions answered',
    caseGenerate: 'Build statement from answers',
    caseSaveDraft: 'Save draft',
    caseSavedNotice: 'Draft saved in your encrypted vault on this phone.',
    caseSavedLocalNotice: 'Draft saved for this session. The encrypted vault is not available in this build.',
    caseSessionNote: 'Vault unavailable: this draft stays only for this session.',
    caseStatementHeading: 'Your statement',
    caseStatementHint:
      'Edit this in your own words. It is capped at 3,400 characters to fit the online complaint form.',
    caseCounterPrefix: 'Characters',
    complaintErrors: {
      name_required: 'Enter a name for this case.',
      name_too_long: 'Use 80 characters or fewer for the case name.',
      statement_too_long: 'Shorten the statement to 3,400 characters or fewer.',
      who_required: 'Say who contacted you.',
      platform_required: 'Say where this happened, for example WhatsApp or Instagram.',
      when_required: 'Say when it started, or write that you are not sure.',
      said_required: 'Describe what was said or shared.',
      want_required: 'Say what you want to happen next.',
      saved_required: 'List what evidence you have saved so far.',
    },
    timelineTitle: 'Timeline',
    timelineIntro: 'Review dated evidence, add manual events, tag items and search locally.',
    timelineEmpty: 'No timeline items yet. Add evidence or create a manual event.',
    timelineDatedHeading: 'Dated',
    timelineUndatedHeading: 'Undated / needs date',
    timelineSearchPlaceholder: 'Search file names, notes or tags',
    timelineSearchButton: 'Search',
    timelineFilterAll: 'All tags',
    timelineManualHeading: 'Manual event',
    timelineManualTitleLabel: 'Event title',
    timelineManualDescriptionLabel: 'Description (optional)',
    timelineManualDateLabel: 'Event date (YYYY-MM-DD, optional)',
    timelineManualDateHint: 'Leave empty if the date is unknown.',
    timelineAddEvent: 'Add manual event',
    timelineSaveEvent: 'Save event',
    timelineCancel: 'Cancel',
    timelineEdit: 'Edit',
    timelineDelete: 'Delete',
    timelineDeleteConfirmTitle: 'Delete event?',
    timelineDeleteConfirmBody: 'This removes the manual event \"{title}\".',
    timelineTagPlaceholder: 'Add a tag',
    timelineTagAdd: 'Add tag',
    timelineTagRemoveLabel: 'Remove tag',
    timelineManualBadge: 'Manual event',
    timelineInvalidTitle: 'Enter a title of 120 characters or fewer.',
    timelineInvalidDate: 'Use a real date in YYYY-MM-DD format or leave it empty.',
    timelineInvalidTag: 'Enter a tag of 1 to 32 characters.',
    timelineEventAdded: 'Manual event added.',
    timelineEventUpdated: 'Manual event updated.',
    timelineEventDeleted: 'Manual event deleted.',
    timelineLoadError: 'The timeline could not be loaded. Try again.',
    timelineSessionNote: 'Vault unavailable: timeline changes last only for this session.',
    insightWhatsApp: 'WhatsApp: {count} messages, {senders} senders',
    insightWhatsAppRange: 'WhatsApp: {count} messages, {senders} senders ({first} to {last})',
    insightPdfText: 'PDF: {pages} page(s), text layer found',
    insightPdfNoText: 'PDF: {pages} page(s), no text layer',
    insightImage: 'Image: {width} × {height}',
    insightImageDated: 'Image: {width} × {height}, taken {date}',
    intakeErrors: {
      permission_denied:
        'Permission was denied. Allow access in Android settings or choose another option.',
      picker_failed: 'The picker could not open. Try again.',
      empty_file: 'That file is empty or could not be read. Choose another file.',
      too_large: 'That file is larger than 10 MB. Choose a smaller file.',
      too_many_files:
        'You have reached the 10-file limit. Remove an item before adding more.',
      unsupported_type:
        'That file type is not supported here. Choose an image, a .txt/.zip chat export or a PDF.',
      copy_failed:
        'The file could not be copied into private storage. Check free space and try again.',
      hash_failed:
        'The private copy could not be hashed. Try again.',
      generic: 'Something went wrong. Try again.',
    },
  },
  ur: {
    title: 'ہرشیلڈ ایویڈنس',
    tagline: 'آپ کے شواہد۔ آپ کا فون۔ آپ کا اگلا قدم۔',
    consentHeading: 'شروع کرنے سے پہلے',
    consentIntro:
      'ہرشیلڈ ایویڈنس مکمل طور پر آپ کے فون پر آف لائن کام کرتی ہے۔ کچھ بھی اپ لوڈ نہیں ہوتا، کسی اکاؤنٹ کی ضرورت نہیں، اور اصل فائلیں کبھی تبدیل نہیں ہوتیں۔',
    notLegalAdvice: 'میں سمجھتا/سمجھتی ہوں کہ یہ ایپ قانونی مشورہ نہیں دیتی۔',
    notPolice:
      'میں سمجھتا/سمجھتی ہوں کہ یہ ایپ پولیس نہیں ہے اور نہ ہی شکایت درج کرتی ہے یا تحفظ کی ضمانت دیتی ہے۔',
    startOffline: 'آف لائن شروع کریں',
    languageToggle: 'English',
    helplinesHeading: 'ہیلپ لائنز',
    errorSave: 'شروع کرنے سے پہلے دونوں اقرار ضروری ہیں۔',
    offlineBadge: 'آف لائن • نجی • بغیر اکاؤنٹ',
    homeTitle: 'آپ کے شواہد',
    homeSubtitle: 'اس فون پر نجی طور پر محفوظ شواہد دیکھیں اور نیا ثبوت شامل کریں۔',
    homeAddEvidence: 'ثبوت شامل کریں',
    homeSavedCountPrefix: 'نجی طور پر محفوظ',
    homeEmptyHint: 'ابھی کوئی ثبوت محفوظ نہیں۔ پہلا ثبوت شامل کریں۔',
    addEvidenceTitle: 'ثبوت شامل کریں',
    addEvidenceIntro:
      'اسکرین شاٹ، تصویر، چیٹ ایکسپورٹ یا دستاویز منتخب کریں تاکہ اس فون کی نجی اسٹوریج میں کاپی ہو سکے۔ اصل فائلیں نہیں بدلتیں۔',
    addEvidencePrivateNote:
      'منتخب فائلیں صرف اسی ایپ کی نجی اسٹوریج میں کاپی ہوتی ہیں۔ ہیشنگ اور انکرپشن اگلے مراحل میں آئیں گے۔',
    savedCountPrefix: 'محفوظ شدہ فائلیں',
    addEvidenceLimits: 'حد: 10 فائلیں، ہر فائل زیادہ سے زیادہ 10 MB۔',
    addEvidenceEmpty: 'ابھی کوئی فائل شامل نہیں کی گئی۔',
    backHome: 'ہوم پر واپس جائیں',
    takePhoto: 'تصویر لیں',
    choosePhoto: 'اسکرین شاٹ یا تصویر منتخب کریں',
    pathScreenshotPhoto: 'اسکرین شاٹ یا تصویر',
    pathChatExport: 'چیٹ ایکسپورٹ',
    pathChatExportHint: 'واٹس ایپ یا دوسری چیٹ کا .txt یا .zip ایکسپورٹ',
    importChatExport: 'چیٹ ایکسپورٹ منتخب کریں',
    pathLink: 'لنک یا پروفائل',
    pathAudio: 'آڈیو نوٹ یا ریکارڈنگ',
    pathVideo: 'ویڈیو',
    pathDocument: 'دستاویز، PDF یا اسکین',
    pathDocumentHint: 'PDF فائل منتخب کریں',
    chooseDocument: 'PDF منتخب کریں',
    pathManualNote: 'دستی نوٹ',
    pathPlanned: 'بعد کے مرحلے کے لیے منصوبہ',
    pathLinkHint:
      'لنک، یوزر نیم یا مختصر متن محفوظ کریں۔ یہ اس فون پر متن کی فائل بن کر رہتا ہے۔',
    pathLinkPlaceholder: 'لنک پیسٹ کریں یا پروفائل کا نام لکھیں',
    pathLinkSave: 'لنک یا پروفائل محفوظ کریں',
    pathManualHint: 'جو ہوا اس کے بارے میں اپنا نوٹ لکھیں۔ یہ اصل ثبوت نہیں، لیکن سیاق و سباق دیتا ہے۔',
    pathManualPlaceholder: 'اپنا نوٹ یہاں لکھیں',
    pathManualSave: 'دستی نوٹ محفوظ کریں',
    pathAudioHint: 'آڈیو فائل منتخب کریں (10 MB تک)۔ مائیکروفون سے ریکارڈنگ فعال نہیں ہے۔',
    pathAudioPick: 'آڈیو فائل منتخب کریں',
    pathVideoHint: 'ویڈیو فائل منتخب کریں (10 MB تک)۔ ریکارڈنگ فعال نہیں ہے۔',
    pathVideoPick: 'ویڈیو فائل منتخب کریں',
    pathEmptyText: 'محفوظ کرنے سے پہلے کچھ لکھیں۔',
    qualityPrefix: 'معیار',
    qualityLabels: {
      low: 'کم',
      medium: 'درمیانہ',
      high: 'زیادہ',
    },
    remove: 'ہٹائیں',
    removeTitle: 'آئٹم ہٹائیں؟',
    removeConfirmBody: 'یہ "{name}" کی نجی کاپی حذف کر دے گا۔',
    cancel: 'منسوخ کریں',
    addedNoticePrefix: 'شامل کیا گیا',
    shareSheetTitle: 'ہرشیلڈ کو شیئر کیا گیا',
    shareSheetTextUnsupported:
      'شیئر کردہ متن یا لنک ابھی محفوظ نہیں ہو سکتے۔ یہاں سے اسکرین شاٹ، چیٹ ایکسپورٹ یا PDF شامل کریں۔',
    shareSheetUnsupportedFiles:
      'کچھ شیئر کردہ فائلیں چھوڑ دی گئیں کیونکہ یہ قسم یہاں سپورٹ نہیں کرتی۔',
    duplicateNotice: 'یہ فائل پہلے ہی محفوظ ہے، اس لیے دہری کاپی شامل نہیں کی گئی۔',
    fingerprintPrefix: 'SHA-256',
    homeOpenTimeline: 'ٹائم لائن کھولیں',
    homeOpenCase: 'شکایت کا فارم',
    homeOpenExport: 'بنڈل ایکسپورٹ کریں',
    homeOpenPrivacy: 'پرائیویسی اور تحفظ',
    homeLoadDemo: 'مصنوعی ڈیمو کیس لوڈ کریں',
    homeDemoConfirmTitle: 'مصنوعی ڈیمو ڈیٹا لوڈ کریں؟',
    homeDemoConfirmBody:
      'یہ QA کے لیے ایک فرضی ڈیمو کیس، دو فرضی واقعات اور دو فرضی نوٹ شامل کرتا ہے۔ اس میں کسی حقیقی شخص کا ڈیٹا نہیں اور اسے پرائیویسی اور تحفظ اسکرین سے حذف کیا جا سکتا ہے۔',
    homeDemoDoneTitle: 'ڈیمو ڈیٹا لوڈ ہو گیا',
    homeDemoDoneBody: 'ٹیسٹنگ کے لیے مصنوعی ڈیمو کیس شامل ہو گیا۔',
    safetyHeading: 'تحفظ کارڈز',
    safetyIntro:
      'یہ نمبر آف لائن رابطے ہیں۔ اپنی صورتحال کے مطابق کردار منتخب کریں۔',
    safetyRoleEmergency: 'ہنگامی امداد',
    safetyRoleCounselling: 'مشاورت اور مدد',
    safetyRoleReporting: 'رپورٹنگ کا ذریعہ',
    safetyDisclaimer:
      'ہیلپ لائن پر کال کرنے سے تحفظ یا نتیجے کی ضمانت نہیں ملتی۔ یہ ایپ پولیس نہیں ہے اور قانونی مشورہ نہیں دیتی۔',
    safetyHelplineLabels: {
      police: 'پولیس',
      rescue: 'ریسکیو',
      pcsw: 'PCSW ہیلپ لائن',
      drf: 'DRF ہیلپ لائن',
      nccia: 'NCCIA ہیلپ لائن',
    },
    privacyTitle: 'پرائیویسی اور تحفظ',
    privacyIntro:
      'تحفظ کارڈز دیکھیں، شواہد یا کیس کا ڈیٹا مستقل طور پر حذف کریں، اور مقامی ایکشن لاگ پڑھیں۔',
    privacySafetyHeading: 'ہیلپ لائنیں اور ان کا کردار',
    privacyDeleteHeading: 'میرا ڈیٹا حذف کریں',
    privacyDeleteItem: 'یہ آئٹم حذف کریں',
    privacyDeleteItemConfirmTitle: 'یہ آئٹم مستقل حذف کریں؟',
    privacyDeleteItemConfirmBody:
      'یہ “{name}” کی نجی فائل، اخذ کردہ متن، تلاش انڈیکس اندراجات، ٹیگ اور ٹائم لائن لنکس مستقل طور پر حذف کر دے گا۔ اسے واپس نہیں لایا جا سکتا۔',
    privacyDeleteConfirmButton: 'مستقل حذف کریں',
    privacyDeleteCase: 'کیس اور بیان حذف کریں',
    privacyDeleteCaseConfirmTitle: 'کیس اور بیان حذف کریں؟',
    privacyDeleteCaseConfirmBody:
      'یہ کیس “{name}”، شکایت کا بیان، جوابات اور دستی ٹائم لائن واقعات حذف کر دے گا۔ محفوظ شواہد تب تک رہیں گے جب تک آپ انہیں حذف نہ کریں۔',
    privacyDeleteAll: 'دستبرداری اور سارا ڈیٹا حذف کریں',
    privacyDeleteAllConfirmTitle: 'دستبرداری اور سب کچھ حذف کریں؟',
    privacyDeleteAllConfirmBody:
      'یہ ہر نجی شواہد فائل، ہر ایکسپورٹ، کیس اور بیان، انکرپٹڈ والٹ، والٹ چابی اور رضامندی حذف کر دے گا۔ ایپ ابتدائی اسکرین پر واپس آ جائے گی۔ اسے واپس نہیں لایا جا سکتا۔',
    privacyDeleteAllButton: 'سارا ڈیٹا حذف کریں',
    privacyDeleteNotice: 'آئٹم اور اس کی نجی کاپی حذف ہو گئی۔',
    privacyCaseDeletedNotice: 'کیس اور بیان حذف ہو گیا۔',
    privacyAllDeletedNotice: 'سارا ڈیٹا حذف ہو گیا۔ ابتدائی اسکرین پر واپس جا رہے ہیں۔',
    privacyAuditHeading: 'مقامی ایکشن لاگ',
    privacyAuditEmpty: 'ابھی کوئی ایکشن درج نہیں۔',
    privacyAuditSessionNote:
      'والٹ دستیاب نہیں: اس بلڈ میں ایکشن لاگ محفوظ نہیں ہوتا۔',
    privacyAuditActions: {
      captured: 'ثبوت کیپچر کیا',
      imported: 'ثبوت درآمد کیا',
      hashed: 'ثبوت ہیش اور محفوظ کیا',
      exported: 'ایکسپورٹ بنڈل بنایا',
      shared: 'شیئر شیٹ کھولی',
      deleted: 'ڈیٹا حذف کیا',
      withdrawn: 'دستبرداری اور سارا ڈیٹا حذف کیا',
      consent_saved: 'رضامندی قبول کی',
      consent_cleared: 'رضامندی ختم کی',
    },
    privacyDuplicateHeading: 'دہری فائلیں شامل نہیں کی گئیں',
    privacyDuplicateNone: 'کوئی دہری فائل لنک نہیں ہوئی۔',
    privacyDuplicateLine: 'محفوظ آئٹم کی دہری کاپی: {name}',
    privacyVaultSessionNote:
      'والٹ دستیاب نہیں: یہاں کے حذف ایکشن صرف اس سیشن اور ایپ فائلوں پر لاگو ہوتے ہیں۔',
    privacyBackHome: 'ہوم پر واپس جائیں',
    duplicateLinkedNotice: 'یہ فائل پہلے ہی محفوظ ہے، اس لیے دوبارہ شامل نہیں کی گئی۔ دونوں نام لنک ہو گئے ہیں۔',
    exportTitle: 'بنڈل ایکسپورٹ کریں',
    exportIntro:
      'اس فون پر complaint-bundle.zip بنائیں جس میں چار PDFs، manifest.json، hashes.txt، آف لائن verify.html اور صرف وہ شواہد ہوں جن کی آپ کے پرائیویسی لیول اجازت دیں۔',
    exportCaseLabel: 'کیس',
    exportStatementLabel: 'بیان کی لمبائی',
    exportChecklistHeading: 'بنڈل کا مواد',
    exportPdfList: 'statement.pdf، timeline.pdf، evidence-index.pdf، legal-notes.pdf',
    exportEvidenceCountPrefix: 'محفوظ شواہد',
    exportGenerate: 'بنڈل بنائیں',
    exportGenerating: 'بنڈل بن رہا ہے…',
    exportReadyTitle: 'بنڈل تیار ہے',
    exportSizeLabel: 'سائز',
    exportIncludedLabel: 'شامل فائلیں',
    exportExcludedHeading: 'شامل نہیں',
    exportNoExcluded: 'کوئی چیز نہیں چھوڑی گئی۔',
    exportSizeGuardHeading: 'سرکاری حد کی جانچ (10 فائلیں × 10 MB)',
    exportSizeSlotsPrefix: 'چار PDFs کے بعد شواہد کی جگہیں',
    exportSizeOverFileWarning:
      '10 سے زیادہ فائلیں جمع ہو جائیں گی۔ نیچے تجویز کردہ رکھی گئی فائلیں اور چھوڑے گئے آئٹم دکھائے گئے ہیں۔',
    exportSizeTooLargeWarning:
      '10 MB سے بڑی فائل شامل نہیں ہو سکتی۔ چھوٹی کاپی منتخب کریں یا اسے نجی والٹ میں رہنے دیں۔',
    exportSizeLeftOutWarning: 'کچھ آئٹم آپ کے انتخاب سے چھوڑے گئے ہیں۔',
    exportSuggestionNote:
      'تجویز کردہ ترتیب: چیٹ ایکسپورٹ اور دستاویزات پہلے، پھر بہتر معیار، پھر پہلے درآمد شدہ۔ کیا رکھنا ہے یہ آپ کا فیصلہ ہے۔',
    exportKeepItem: 'بنڈل میں رکھیں',
    exportDropItem: 'چھوڑ دیں',
    exportKeptPrefix: 'بنڈل میں',
    exportDropConfirmTitle: 'یہ آئٹم چھوڑ دیں؟',
    exportDropConfirmBody:
      'یہ آئٹم آپ کے نجی والٹ میں رہے گا لیکن complaint-bundle.zip میں شامل نہیں ہوگا۔',
    privacySectionHeading: 'ہر محفوظ آئٹم کا پرائیویسی لیول',
    privacyTierPrefix: 'پرائیویسی لیول',
    privacyTierDescriptions: {
      T0: 'صرف میٹاڈیٹا: مینی فیسٹ میں فائل کا نام اور قسم۔ کوئی ہیش، تاریخ یا فائل نہیں۔',
      T1: 'ہیش + تاریخ: مینی فیسٹ میں SHA-256 اور ریکارڈ شدہ تاریخ۔ کوئی فائل یا پیش منظر نہیں۔',
      T2: 'ریڈیکٹڈ پیش منظر: آپ کے کالے ڈبوں والی صرف PNG کاپی۔ اصل فائل شامل نہیں۔',
      T3: 'خفیہ فائل: بنڈل میں AES-256-GCM کاپی۔ چابی الگ شیئر ہوتی ہے اور 7 دن بعد ختم ہو جاتی ہے۔',
      T4: 'مکمل اصل فائل: پوری نجی کاپی شامل ہوتی ہے۔ صرف اس وقت منتخب کریں جب آپ اسے شیئر کرنا چاہتے/چاہتی ہیں۔',
    },
    privacyIntimateNote:
      'ہر آئٹم، بشمول ذاتی یا حساس میڈیا، T1 سے شروع ہوتا ہے۔ جب تک آپ اصل فائل شیئر کرنے کا واضح فیصلہ نہ کریں T4 نہ چنیں۔',
    privacyT4ConfirmTitle: 'مکمل اصل فائل شامل کریں؟',
    privacyT4ConfirmBody:
      'T4 پوری فائل complaint-bundle.zip میں شامل کرتا ہے۔ بنڈل رکھنے والا کوئی بھی اسے کھول سکتا ہے۔ T4 صرف اس وقت چنیں جب آپ واقعی یہ اصل فائل شیئر کرنا چاہتے/چاہتی ہیں۔',
    privacyT4ConfirmButton: 'مکمل اصل فائل شامل کریں',
    privacyRedactionHeading: 'T2 پیش منظر ریڈیکٹ کریں',
    privacyRedactionHint:
      'ڈبہ شامل کریں، پھر اس کی جگہ اور سائز فیصد میں لکھیں۔ پیش منظر محفوظ ہونے سے پہلے ریڈیکٹڈ حصے کالے پکسل بن جاتے ہیں۔',
    privacyRedactionPngOnly:
      'اس ورژن میں صرف PNG تصاویر ریڈیکٹ ہو سکتی ہیں۔ PNG اسکرین شاٹ استعمال کریں یا اس فائل کے لیے دوسرا لیول چنیں۔',
    privacyRedactionNeeded: 'بنڈل بنانے سے پہلے کم از کم ایک ریڈیکشن ڈبہ شامل کریں۔',
    privacyAddBox: 'ریڈیکشن ڈبہ شامل کریں',
    privacyRemoveBox: 'ڈبہ ہٹائیں',
    privacyBoxPrefix: 'ڈبہ',
    privacyBoxX: 'X %',
    privacyBoxY: 'Y %',
    privacyBoxW: 'چوڑائی %',
    privacyBoxH: 'اونچائی %',
    privacyDescriptionLabel: 'شواہد کی فہرست کے لیے تفصیل (اختیاری)',
    privacyT3Note:
      'محدود وقت کی چابی کے ساتھ خفیہ کاپی (7 دن)۔ چابی بنڈل بننے کے بعد دکھائی جاتی ہے اور ZIP کے اندر کبھی نہیں رکھی جاتی۔',
    privacyKeysHeading: 'T3 ڈکرپشن چابیاں (الگ شیئر کریں)',
    privacyKeyExpiresPrefix: 'میعاد ختم',
    privacyKeyBase64Prefix: 'چابی',
    privacyKeyLocalNote:
      'یہ چابیاں صرف اسی ایکسپورٹ نتیجے میں رہتی ہیں۔ میعاد ختم ہونے سے پہلے چابی بنڈل سے الگ کاپی یا شیئر کریں۔',
    otsHeading: 'اختیاری ٹائم اسٹیمپ ثبوت (OpenTimestamps)',
    otsOptInLabel: 'اس بنڈل کے لیے OpenTimestamps اینکر بھی درخواست کریں',
    otsOptInHint:
      'پہلے سے بند ہے۔ جب آپ اسے آن کریں گے تو صرف complaint-bundle.zip کا SHA-256 ڈائجسٹ HTTPS کے ذریعے عوامی OpenTimestamps کیلنڈر کو بھیجا جائے گا۔ کوئی فائل مواد، اکاؤنٹ یا ادائیگی نہیں۔ انٹرنیٹ نہ ہو یا کیلنڈر نہ ملے تو اینکر کو “نہیں بنا” لکھا جائے گا۔',
    otsCreatedStatus: 'ٹائم اسٹیمپ ثبوت بن گیا اور بنڈل کے ساتھ محفوظ ہو گیا۔',
    otsNotCreatedStatus: 'ٹائم اسٹیمپ ثبوت نہیں بنا۔',
    otsDigestPrefix: 'بھیجا گیا ڈائجسٹ',
    otsProofSavedPrefix: 'ثبوت فائل',
    otsReasons: {
      'opt-in-required': 'آپ نے اختیاری اینکر آن نہیں کیا۔',
      'invalid-digest': 'بنڈل ڈائجسٹ درست نہیں تھا، اس لیے کچھ نہیں بھیجا گیا۔',
      offline: 'انٹرنیٹ کنکشن نہیں۔ کچھ نہیں بھیجا گیا اور اینکر نہیں بنا۔',
      unreachable: 'ٹائم اسٹیمپ کیلنڈر وقت پر نہیں ملا۔ کچھ تبدیل نہیں ہوا۔',
      'http-error': 'ٹائم اسٹیمپ کیلنڈر نے غلطی دی۔ اینکر نہیں بنا۔',
      'empty-proof': 'ٹائم اسٹیمپ کیلنڈر نے خالی ثبوت دیا، اس لیے اینکر نہیں بنا۔',
    },
    otsReasonUnknown: 'ٹائم اسٹیمپ اینکر نہیں بن سکا۔',
    exportShare: 'بنڈل شیئر کریں',
    exportSharedNotice: 'شیئر شیٹ کھل گئی۔ بنڈل اس فون پر محفوظ رہتا ہے۔',
    exportShareUnavailable: 'اس بلڈ میں شیئرنگ دستیاب نہیں۔ بنڈل پھر بھی اس فون پر محفوظ ہے۔',
    exportShareFailed: 'شیئر شیٹ نہیں کھل سکی۔ بنڈل پھر بھی اس فون پر محفوظ ہے۔',
    exportKeepLocalNote:
      'کچھ بھی خودبخود اپ لوڈ نہیں ہوتا۔ بنڈل شیئر کرنا یا نہ کرنا آپ کا فیصلہ ہے۔',
    exportError: 'بنڈل نہیں بن سکا۔ دوبارہ کوشش کریں۔',
    exportSessionNote: 'والٹ دستیاب نہیں: صرف اس سیشن کے شواہد اور ٹائم لائن استعمال ہو رہی ہے۔',
    exportReasons: {
      'over-10mb': '10 MB سے بڑی ہے، اس لیے شامل نہیں ہو سکتی۔',
      'over-10-file-limit': 'بنڈل 10 فائلوں کی حد پر ہونے کی وجہ سے چھوڑ دی گئی۔',
      'redaction-missing': 'اس آئٹم کا ریڈیکٹڈ پیش منظر ابھی نہیں بنا۔',
      'redaction-unavailable-type': 'اس ورژن میں صرف PNG تصاویر ریڈیکٹ ہو سکتی ہیں۔',
      'redaction-failed': 'اس تصویر کا ریڈیکٹڈ پیش منظر نہیں بن سکا۔',
      'redacted-preview-required': 'شامل کرنے سے پہلے ریڈیکٹڈ پیش منظر ضروری ہے۔',
      'encryption-required': 'شامل کرنے سے پہلے محدود وقت کی خفیہ کاپی ضروری ہے۔',
      'file-unavailable': 'نجی کاپی پڑھی نہیں جا سکی۔',
      'left-out-by-user': 'آپ نے یہ آئٹم شامل نہ کرنے کا انتخاب کیا۔',
    },
    exportReasonUnknown: 'یہ آئٹم شامل نہیں کیا گیا۔',
    caseTitle: 'شکایت کا بیان',
    caseIntro:
      'اپنی شکایت تیار کرنے کے لیے چند آسان سوالات کے جواب دیں۔ آپ کے جوابات اسی فون پر رہتے ہیں اور آپ انہیں کسی بھی وقت بدل سکتے ہیں۔',
    caseNameLabel: 'کیس کا نام',
    caseFormHeading: 'آپ کے جوابات',
    caseWhoLabel: 'آپ سے کس نے رابطہ کیا؟',
    casePlatformLabel: 'یہ کہاں ہوا؟ (مثلاً واٹس ایپ، انسٹاگرام یا ایس ایم ایس)',
    caseWhenLabel: 'یہ کب شروع ہوا؟ (معلوم نہ ہو تو “پتہ نہیں” لکھیں)',
    caseSaidLabel: 'کیا کہا گیا یا کیا شیئر کیا گیا؟',
    caseWantLabel: 'آپ آگے کیا چاہتے/چاہتی ہیں؟',
    caseSavedLabel: 'آپ نے اب تک کون سے شواہد محفوظ کیے ہیں؟',
    caseProgressPrefix: 'جواب دیے گئے سوالات',
    caseGenerate: 'جوابات سے بیان بنائیں',
    caseSaveDraft: 'ڈرافٹ محفوظ کریں',
    caseSavedNotice: 'ڈرافٹ اس فون کے انکرپٹڈ والٹ میں محفوظ ہو گیا۔',
    caseSavedLocalNotice: 'ڈرافٹ صرف اس سیشن کے لیے محفوظ ہو گیا۔ اس بلڈ میں انکرپٹڈ والٹ دستیاب نہیں۔',
    caseSessionNote: 'والٹ دستیاب نہیں: یہ ڈرافٹ صرف اس سیشن تک رہے گا۔',
    caseStatementHeading: 'آپ کا بیان',
    caseStatementHint:
      'اسے اپنے الفاظ میں لکھیں۔ آن لائن شکایت فارم میں فٹ ہونے کے لیے اس کی حد 3,400 حروف ہے۔',
    caseCounterPrefix: 'حروف',
    complaintErrors: {
      name_required: 'اس کیس کا نام لکھیں۔',
      name_too_long: 'کیس کے نام کے لیے 80 حروف یا کم استعمال کریں۔',
      statement_too_long: 'بیان کو 3,400 حروف یا کم کر دیں۔',
      who_required: 'لکھیں کہ آپ سے کس نے رابطہ کیا۔',
      platform_required: 'لکھیں کہ یہ کہاں ہوا، مثلاً واٹس ایپ یا انسٹاگرام۔',
      when_required: 'لکھیں کہ یہ کب شروع ہوا، یا لکھیں کہ آپ کو یقین نہیں۔',
      said_required: 'لکھیں کہ کیا کہا گیا یا شیئر کیا گیا۔',
      want_required: 'لکھیں کہ آپ آگے کیا چاہتے/چاہتی ہیں۔',
      saved_required: 'لکھیں کہ آپ نے اب تک کون سے شواہد محفوظ کیے ہیں۔',
    },
    timelineTitle: 'ٹائم لائن',
    timelineIntro: 'تاریخ والے شواہد دیکھیں، دستی واقعہ شامل کریں، ٹیگ لگائیں اور مقامی تلاش کریں۔',
    timelineEmpty: 'ابھی ٹائم لائن میں کچھ نہیں۔ ثبوت شامل کریں یا دستی واقعہ بنائیں۔',
    timelineDatedHeading: 'تاریخ کے ساتھ',
    timelineUndatedHeading: 'بغیر تاریخ / تاریخ درکار',
    timelineSearchPlaceholder: 'فائل نام، نوٹ یا ٹیگ تلاش کریں',
    timelineSearchButton: 'تلاش کریں',
    timelineFilterAll: 'تمام ٹیگ',
    timelineManualHeading: 'دستی واقعہ',
    timelineManualTitleLabel: 'واقعہ کا عنوان',
    timelineManualDescriptionLabel: 'تفصیل (اختیاری)',
    timelineManualDateLabel: 'واقعہ کی تاریخ (YYYY-MM-DD، اختیاری)',
    timelineManualDateHint: 'تاریخ معلوم نہ ہو تو خالی چھوڑ دیں۔',
    timelineAddEvent: 'دستی واقعہ شامل کریں',
    timelineSaveEvent: 'واقعہ محفوظ کریں',
    timelineCancel: 'منسوخ کریں',
    timelineEdit: 'ترمیم',
    timelineDelete: 'حذف کریں',
    timelineDeleteConfirmTitle: 'واقعہ حذف کریں؟',
    timelineDeleteConfirmBody: 'یہ دستی واقعہ \"{title}\" کو حذف کر دے گا۔',
    timelineTagPlaceholder: 'ٹیگ شامل کریں',
    timelineTagAdd: 'ٹیگ لگائیں',
    timelineTagRemoveLabel: 'ٹیگ ہٹائیں',
    timelineManualBadge: 'دستی واقعہ',
    timelineInvalidTitle: '120 حروف یا کم کا عنوان درج کریں۔',
    timelineInvalidDate: 'YYYY-MM-DD میں درست تاریخ لکھیں یا خالی چھوڑ دیں۔',
    timelineInvalidTag: '1 سے 32 حروف کا ٹیگ درج کریں۔',
    timelineEventAdded: 'دستی واقعہ شامل ہو گیا۔',
    timelineEventUpdated: 'دستی واقعہ اپ ڈیٹ ہو گیا۔',
    timelineEventDeleted: 'دستی واقعہ حذف ہو گیا۔',
    timelineLoadError: 'ٹائم لائن لوڈ نہیں ہو سکی۔ دوبارہ کوشش کریں۔',
    timelineSessionNote: 'والٹ دستیاب نہیں: ٹائم لائن تبدیلیاں صرف اس سیشن تک رہیں گی۔',
    insightWhatsApp: 'واٹس ایپ: {count} پیغامات، {senders} بھیجنے والے',
    insightWhatsAppRange: 'واٹس ایپ: {count} پیغامات، {senders} بھیجنے والے ({first} سے {last})',
    insightPdfText: 'PDF: {pages} صفحے، متن کی پرت موجود ہے',
    insightPdfNoText: 'PDF: {pages} صفحے، متن کی پرت نہیں',
    insightImage: 'تصویر: {width} × {height}',
    insightImageDated: 'تصویر: {width} × {height}، تاریخ {date}',
    intakeErrors: {
      permission_denied:
        'اجازت سے انکار کیا گیا۔ اینڈرائیڈ سیٹنگز میں اجازت دیں یا دوسرا آپشن منتخب کریں۔',
      picker_failed: 'پکر نہیں کھل سکا۔ دوبارہ کوشش کریں۔',
      empty_file: 'یہ فائل خالی ہے یا پڑھی نہیں جا سکی۔ دوسری فائل منتخب کریں۔',
      too_large: 'یہ فائل 10 MB سے بڑی ہے۔ چھوٹی فائل منتخب کریں۔',
      too_many_files: '10 فائلوں کی حد پوری ہو گئی ہے۔ مزید شامل کرنے سے پہلے کوئی آئٹم ہٹائیں۔',
      unsupported_type:
        'اس جگہ یہ فائل قسم سپورٹ نہیں کرتی۔ تصویر، .txt/.zip چیٹ ایکسپورٹ یا PDF منتخب کریں۔',
      copy_failed:
        'فائل نجی اسٹوریج میں کاپی نہیں ہو سکی۔ جگہ چیک کریں اور دوبارہ کوشش کریں۔',
      hash_failed:
        'نجی کاپی کا ہیش نہیں بن سکا۔ دوبارہ کوشش کریں۔',
      generic: 'کچھ غلط ہو گیا۔ دوبارہ کوشش کریں۔',
    },
  },
};
