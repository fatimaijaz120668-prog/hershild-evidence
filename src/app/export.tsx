import React from 'react';

import { PlaceholderScreen } from '../components/PlaceholderScreen';

export default function ExportRoute() {
  return (
    <PlaceholderScreen
      title="Export bundle"
      description="Generate complaint-bundle.zip with manifest.json, statement.pdf, timeline.pdf, evidence-index.pdf, legal-notes.pdf, hashes.txt and offline verify.html — within 10 files × 10 MB."
      step="build-order steps 8–10 (PDF templates, ZIP bundle, size guard)"
    />
  );
}
