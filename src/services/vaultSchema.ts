export const DEFAULT_CASE_ID = 'case_default';
export const VAULT_SCHEMA_VERSION = 2;

export const VAULT_SCHEMA_STATEMENTS: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS consent (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    version TEXT NOT NULL,
    accepted_at TEXT NOT NULL,
    language TEXT NOT NULL CHECK (language IN ('en','ur')),
    not_legal_advice INTEGER NOT NULL CHECK (not_legal_advice = 1),
    not_police INTEGER NOT NULL CHECK (not_police = 1)
  )`,
  `CREATE TABLE IF NOT EXISTS cases (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL CHECK (length(trim(name)) > 0),
    statement TEXT NOT NULL DEFAULT '',
    form_data TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS artifacts (
    id TEXT PRIMARY KEY,
    case_id TEXT NOT NULL REFERENCES cases(id),
    source_type TEXT NOT NULL CHECK (source_type IN
      ('screenshot_photo','chat_export','link','audio','video','document','manual_note')),
    source_method TEXT NOT NULL CHECK (source_method IN
      ('camera','gallery','document_picker','share_sheet','recorder','manual')),
    file_name TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL CHECK (size_bytes > 0),
    local_uri TEXT NOT NULL,
    imported_at TEXT NOT NULL,
    sha256 TEXT NOT NULL CHECK (length(sha256) = 64),
    capture_time TEXT,
    status TEXT NOT NULL CHECK (status IN ('pending','ready','failed','deleted')),
    quality TEXT CHECK (quality IN ('low','medium','high')),
    quality_reason TEXT,
    privacy_tier TEXT NOT NULL DEFAULT 'T1' CHECK (privacy_tier IN ('T0','T1','T2','T3','T4')),
    text_content TEXT,
    description TEXT,
    redaction_boxes TEXT,
    parser_summary TEXT,
    created_at TEXT NOT NULL,
    deleted_at TEXT
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_artifacts_sha256_active
    ON artifacts(sha256) WHERE deleted_at IS NULL`,
  `CREATE TABLE IF NOT EXISTS timeline_events (
    id TEXT PRIMARY KEY,
    case_id TEXT NOT NULL REFERENCES cases(id),
    artifact_id TEXT REFERENCES artifacts(id),
    title TEXT NOT NULL,
    description TEXT,
    event_time TEXT,
    manual INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS tags (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE
  )`,
  `CREATE TABLE IF NOT EXISTS artifact_tags (
    artifact_id TEXT NOT NULL REFERENCES artifacts(id),
    tag_id TEXT NOT NULL REFERENCES tags(id),
    PRIMARY KEY (artifact_id, tag_id)
  )`,
  `CREATE TABLE IF NOT EXISTS audit_log (
    id TEXT PRIMARY KEY,
    action TEXT NOT NULL CHECK (action IN
      ('captured','imported','hashed','exported','shared','deleted','withdrawn','consent_saved','consent_cleared')),
    entity_id TEXT,
    at TEXT NOT NULL,
    detail TEXT
  )`,
  `CREATE VIRTUAL TABLE IF NOT EXISTS artifact_fts USING fts5(
    artifact_id UNINDEXED, file_name, text_content, tags
  )`,
  `CREATE TABLE IF NOT EXISTS duplicate_links (
    id TEXT PRIMARY KEY,
    artifact_id TEXT NOT NULL REFERENCES artifacts(id),
    file_name TEXT NOT NULL,
    source_type TEXT NOT NULL,
    source_method TEXT NOT NULL,
    sha256 TEXT NOT NULL CHECK (length(sha256) = 64),
    imported_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
];

export const VAULT_SCHEMA_SQL = VAULT_SCHEMA_STATEMENTS.map(
  (statement) => `${statement};`,
).join('\n\n');
