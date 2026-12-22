# Maestro flows

These flows target the Android package `com.hershildeevidence.app` and use the
same `testID` values as the Jest/RNTL tests.

- `onboarding.yaml` — consent gate to Home.
- `add-evidence.yaml` — manual note and link record intake.
- `case-and-export.yaml` — load synthetic demo case, save the complaint draft,
  generate `complaint-bundle.zip`.
- `privacy-delete.yaml` — safety cards, audit log, delete case and
  withdraw/delete-all returning to onboarding.

## Status

The flows are written and stored in the repo, but they were **not run** in this
environment: Maestro and an Android device/emulator were not available here.
Run them on a device with a development build or APK:

```bash
maestro test .maestro/onboarding.yaml
maestro test .maestro/add-evidence.yaml
maestro test .maestro/case-and-export.yaml
maestro test .maestro/privacy-delete.yaml
```

The export flow expects the Android print/sharing modules, so use a development
build (`npm run android`) or an APK, not Expo Go.
