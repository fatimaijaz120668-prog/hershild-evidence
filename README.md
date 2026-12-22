# HerShield Evidence

An offline Android app that helps a person who is being harassed online turn
scattered screenshots, chat exports, links, voice notes, videos and documents
into a dated, SHA-256-verified, privacy-graded evidence set and an editable
structured complaint statement — entirely on their own phone.

- No account, no server, no cloud copy, no artificial intelligence.
- Original files are never modified; every artifact is copied into app-private
  storage and hashed on the device.
- Output is a small bundle (`manifest.json`, PDFs, `hashes.txt`, `verify.html`)
  that fits the official NCCIA limit of 10 files × 10 MB.
- It prepares evidence; it does not file complaints, replace a lawyer, replace
  the police or guarantee safety.
- Free and open source under the MIT license.

## Stack

Expo SDK 58, React Native 0.88, TypeScript, Expo Router, **gluestack-ui v5**
(gluestack.io) with Tailwind CSS v4 via UniWind, Zustand, Zod, SQLite with
SQLCipher, Android Keystore, SHA-256, PDF/ZIP export, Jest, React Native Testing
Library and Maestro.

## Requirements

- Node.js 24+
- npm 12+
- Android device with **Expo Go SDK 58** installed for Steps 01–02, or
- Android Studio / Android SDK for a local development build or APK (`npm run
  android` runs `expo run:android`; EAS Build also works) — **required for
  Android share-sheet intake**, because `expo-share-intent` is a native module
  that is not bundled in Expo Go
- Android permissions requested only when used: camera and photo library
  (microphone/audio recording is blocked for now)

## Setup

```bash
npm install
npm start
```

Open the app in an Android emulator or device from the Expo CLI, or build an
installable APK with EAS Build or local Gradle. For share-sheet testing, use a
development build (`npm run android`) or an installed APK: Expo Go cannot
receive shares from other apps (the share-intent hook safely no-ops there).

## Capture and intake (Step 02)

`Add evidence` (`src/screens/AddEvidenceScreen.tsx`) lists all seven planned
capture paths; Step 02 implements three of them:

- **Screenshot or photo** — take a photo or choose an image from the gallery.
- **Chat export** — choose one or more `.txt` / `.zip` chat exports.
- **Document** — choose a PDF.

Link/profile, audio, video and manual-note paths are shown as planned for later
steps. Selected files are copied into the app-private folder
`<documentDirectory>/evidence/intake/` through `expo-file-system`; original
files are only read, never modified or deleted. A Zod draft schema records
source type, MIME type, size, private URI, import time and status, and the
Zustand intake store keeps the in-memory list for the current session.

Guardrails run before copying: 10 files maximum and 10 MB per file, with
separate messages for an empty/unreadable file, an unsupported type, a
permission denial, a cancelled picker and a copy failure. Removing an item asks
for confirmation before deleting its private copy. Home shows the saved count
and links to Add evidence.

### Android share-sheet intake (Step 02b)

Sharing an image, PDF, `.txt` or `.zip` file **to** HerShield Evidence from
another app (for example, a gallery screenshot or a WhatsApp chat export)
routes into `Add evidence` and copies the shared file into the same private
storage through `sourceMethod: 'share_sheet'`. The `expo-share-intent` config
plugin registers Android `ACTION_SEND` filters for `image/*`, `text/*`,
`application/pdf`, `application/zip` and `application/x-zip-compressed`, plus
`ACTION_SEND_MULTIPLE` for images and PDFs. Shared text or links are received
but not stored yet; the screen shows a readable message explaining that links
and manual notes arrive in a later step. Consent is never bypassed: before
consent is recorded, the pending share waits in memory.

The native module is not included in Expo Go, so build a development client or
APK to test external shares (`npx expo prebuild --platform android`, then
`npm run android` or EAS Build). In Expo Go the rest of the app still runs.

### SHA-256 hashing and duplicate detection (Step 03)

Every private copy gets a lowercase 64-hex SHA-256 digest computed locally in
64 KB chunks with a pure-JS incremental hasher (`src/services/sha256.ts`); the
original file is never read after the private copy is verified. If hashing
fails, the partial copy is deleted and no item is recorded. A digest already
saved in the current session is blocked as a duplicate with an honest notice
and the new copy is deleted; different bytes with the same filename are
allowed. Items show a short fingerprint (`SHA-256: xxxxxxxx…`), and
`recheckPrivateCopySha256` re-verifies a saved copy on demand. No network is
used.

### Encrypted vault and Keystore key (Step 04)

`expo-sqlite` is configured with `enableFTS: true` and `useSQLCipher: true`
(plus `expo-secure-store` and `expo-crypto`). A 256-bit random key is generated
with `expo-crypto` and stored in Android Keystore-backed secure storage via
`expo-secure-store`; the SQLCipher database is keyed immediately on open and the
app checks `PRAGMA cipher_version` before it writes anything. If SQLCipher is
not available (for example in Expo Go), the vault fails safely to session
memory and never writes a plaintext database.

Tables: `consent`, `cases`, `artifacts`, `timeline_events`, `tags`,
`artifact_tags`, `audit_log` and `artifact_fts` (FTS5). Consent and saved
artifacts hydrate into the Zustand stores on app start; adding/removing an
artifact updates the vault; clear-all wipes vault rows and resets stores.
SQLCipher requires a development build/APK (`npx expo prebuild`, `npm run
android` or EAS Build).

### Timeline, manual events, tags and search (Step 05)

`Timeline` (`/timeline`) replaces the placeholder and shows saved artifacts plus
manual events. Artifacts with no event date go to the **Undated / needs date**
group; manual events with a date go to **Dated**. Order is deterministic: dated
by event time (newest first) then created time, undated by import time then id.

Users can add, edit and delete manual events (title, optional description,
optional `YYYY-MM-DD` date) with validation and delete confirmation, tag
artifacts, filter by tag, and run a local text search. Artifact search uses the
SQLite FTS5 `artifact_fts` table; manual events match locally; nothing leaves
the phone. If SQLCipher is unavailable (Expo Go), the timeline uses a
session-only in-memory store and says so on screen.

### Deterministic parsers (Step 06)

Parsers run locally on private copies with no AI, OCR, transcription or network
(`src/services/parsers/`); unrecognized or corrupt files stay usable and never
get guessed facts.

- **WhatsApp `.txt` / `.zip`** — parses bracketed and dash date lines (day-first
  or month-first, 12/24-hour times), counts messages, lists senders and the
  first/last message time; zips are opened with pure-JS `fflate` and the first
  parseable `.txt` is used.
- **PDF** — reads page count, detects a text layer, extracts text from
  `Tj`/`TJ` content streams (including zlib/`FlateDecode` streams), and reports
  scanned or encrypted PDFs with no text layer.
- **Images** — reads PNG/JPEG/GIF/WebP/BMP dimensions and JPEG EXIF
  `DateTimeOriginal`/`DateTime` (UTC) from headers; missing metadata is null.

Summaries are Zod-validated (`ParserSummary`), stored on the artifact as
`parserSummary` (and `parser_summary` JSON in the encrypted vault), and shown as
readable insights on Home and Add evidence in English and Urdu.

Not in Step 02/02b/03/04/05/06 yet: PDF/ZIP export.

## Styling system

UI components live in `src/components/ui/` (copied from the gluestack-ui v5
expo-uniwind starter kit) and are themed by `global.css` tokens
(`bg-background`, `text-foreground`, `bg-primary`, ...). `metro.config.js`
wraps Expo's Metro config with `withUniwindConfig`; there is no
`tailwind.config.js` and no `postcss.config.js`.

## Checks

```bash
npm run typecheck
npm test
```

## Project documents

Proposal, diagrams, wireframes and guidance live in the `hershild-evidence_cx`
context engine. The app follows the four codebase-guidance documents
(`01-srs.md`, `02-sdd.md`, `03-test-plan.md`, `04-api-data.md`).

## Status

- **Step 01:** project foundation, Expo Router navigation skeleton, gluestack-ui
  design system, Zustand/Zod baseline and onboarding/consent screen.
- **Step 02:** capture/import intake for screenshots/photos, chat exports and
  PDFs into app-private storage, with 10 × 10 MB guardrails, Home entry point
  and Jest/RNTL tests.
- **Step 02b:** Android share-sheet intake for images, PDFs and `.txt`/`.zip`
  chat exports via `expo-share-intent`, gated by consent, with tests.
- **Step 03–06:** SHA-256 hashing/dedupe, SQLCipher encrypted vault with
  Keystore-backed key, timeline/manual events/tags/search and deterministic
  WhatsApp/PDF/image parsers.
- **Step 07:** structured complaint form and editable statement on `/case`,
  with inline validation, 3,400-character cap, encrypted-vault draft and
  session fallback.
- **Step 08:** four local PDFs (statement, timeline, evidence index, legal
  notes) built from HTML templates with EN/UR support, embedded Noto Nastaliq
  Urdu font and a pure-JS fallback.
- **Step 09:** `complaint-bundle.zip` with manifest, hashes, offline verifier,
  tier-aware evidence, `/export` screen and Android share sheet via
  `expo-sharing`.
- **Step 10:** official-limit size guard (10 files × 10 MB), deterministic
  priority suggestion, user keep/leave-out choice and honest manifest
  exclusions.
- **Step 11:** privacy tiers T0–T4 per artifact, explicit T4 confirmation,
  PNG redaction-box editor for T2 previews, T3 AES-256-GCM encrypted copies
  with a 7-day key shown separately, and a description field for the evidence
  index.

- **Step 12:** real `/privacy` screen with offline safety cards (emergency, counselling and reporting roles for 15, 1122, 1043, 0800-39393 and 1799, no safety guarantee wording), permanent single-item delete (private file, DB row, FTS, tags, timeline links, duplicate links and a content-free audit tombstone), case/statement delete, withdraw-and-delete-all (clears files, exports, vault, Keystore key, consent and memory stores, returns to onboarding), readable local action log, and persistent duplicate linking across restarts.

- **Step 13:** all seven capture paths are live: screenshot/photo, chat export, link/profile text record, audio import, video import, PDF document and manual note (audio/video use the file picker only; microphone recording stays off). New files are saved into private storage with SHA-256 under the same 10 × 10 MB guardrails. Each item gets an honest low/medium/high quality label with a plain reason (not a truth score), and extracted chat/PDF/manual text is written to `artifact_fts.text_content` so search matches file content. New labels exist in English and Urdu with RTL text and 48dp targets.

- **Step 14:** optional OpenTimestamps anchor on the Export screen (off by default). When turned on, only the SHA-256 digest of `complaint-bundle.zip` is sent over HTTPS to a public OpenTimestamps calendar (no file content, no account, no payment). The returned proof and `anchor.json` metadata are saved beside the bundle; offline, timeout, HTTP error and empty proof are reported honestly as "not created" and never fail the export.

- **Step 15:** evaluation and QA support: deterministic synthetic demo seed (`src/services/demoSeed.ts`, also reachable from Home as "Load synthetic demo case"), performance measurement helper (`src/services/perfService.ts`) for device cold start/hash/export timings, Maestro flows in `.maestro/` (written, not run here), device QA checklist and final documentation/PPT in `deliverables/final-docs/`.

## Device QA and known limits

Device/emulator checks still to run on real hardware (see `deliverables/final-docs/device-qa-checklist.md`): SQLCipher open/decrypt and Keystore key, share-sheet intake, real pickers and camera, `expo-print` HTML→PDF with the embedded Urdu font, `expo-sharing` share sheet, T2 redaction overlay, T3 key display, Maestro flows, and performance timings. Automated checks pass on this machine; device-only behavior is not yet verified on a device.
