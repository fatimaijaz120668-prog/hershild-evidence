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
- Android device with **Expo Go SDK 58** installed (current scaffold; UniWind
  needs no custom native build), or
- Android Studio / Android SDK for a local Android build (or EAS Build)

## Setup

```bash
npm install
npm start
```

Open the app in an Android emulator or device from the Expo CLI, or build an
installable APK with EAS Build or local Gradle.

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

Step 01 scaffold: project foundation, navigation skeleton, design system,
Zustand/Zod baseline and the onboarding/consent screen. Evidence capture,
hashing, vault, timeline and export are built in later steps.
