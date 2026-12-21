export interface VerifyFileEntry {
  path: string;
  sha256: string;
  sizeBytes: number;
}

export interface VerificationResult {
  path: string;
  expected: string;
  actual: string | null;
  status: 'pass' | 'fail' | 'missing';
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

/** Pure verification logic mirrored by the inline script in verify.html. */
export function evaluateVerification(
  expectedFiles: VerifyFileEntry[],
  actualDigests: Record<string, string | null | undefined>,
): VerificationResult[] {
  return expectedFiles.map((file) => {
    const actual = actualDigests[file.path] ?? null;
    if (actual === null) {
      return { path: file.path, expected: file.sha256, actual: null, status: 'missing' };
    }
    return {
      path: file.path,
      expected: file.sha256,
      actual,
      status: actual.toLowerCase() === file.sha256.toLowerCase() ? 'pass' : 'fail',
    };
  });
}

/**
 * Self-contained offline verifier. It embeds the expected SHA-256 list and
 * computes digests in the browser with Web Crypto on files the user selects.
 * No network APIs, external URLs or libraries are used.
 */
export function buildVerifyHtml(expectedFiles: VerifyFileEntry[]): string {
  const rows = expectedFiles
    .map(
      (file) =>
        `<tr data-path="${escapeHtml(file.path)}"><td>${escapeHtml(file.path)}</td><td class="hash">${escapeHtml(
          file.sha256,
        )}</td><td class="status">Not checked</td></tr>`,
    )
    .join('\n');
  const expectedJson = safeJsonForScript(expectedFiles);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>HerShield Evidence — Offline verifier</title>
<style>
body { font-family: Helvetica, Arial, sans-serif; margin: 24px; color: #1b1f24; }
h1 { color: #1f4e79; }
.hint { background: #eef2f6; border: 1px solid #d6dce4; border-radius: 6px; padding: 12px; }
table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 13px; }
th, td { border: 1px solid #d6dce4; padding: 7px; text-align: left; vertical-align: top; word-break: break-word; }
th { background: #eef2f6; }
.hash { font-family: 'Courier New', monospace; font-size: 11px; }
.pass { color: #1e6b45; font-weight: 700; }
.fail { color: #a12626; font-weight: 700; }
.missing { color: #8a5a00; font-weight: 700; }
</style>
</head>
<body>
<h1>HerShield Evidence — offline verifier</h1>
<div class="hint">
  <p>This page works offline. It does not upload or send any file.</p>
  <p>Select the files from this bundle (or the <strong>evidence</strong> folder) below. The page recomputes each SHA-256 in your browser and compares it with the exported value. A <strong>fail</strong> row means the file changed after export. A <strong>missing</strong> row means no selected file matched that path.</p>
  <p><label>Select bundle files: <input id="files" type="file" multiple /></label></p>
  <p><label>Or select the evidence folder: <input id="folder" type="file" webkitdirectory multiple /></label></p>
</div>
<table>
<thead><tr><th>File</th><th>Expected SHA-256</th><th>Result</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>
<script>
const expectedFiles = ${expectedJson};
function toHex(buffer) {
  return Array.from(new Uint8Array(buffer)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
}
async function sha256File(file) {
  const buffer = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return toHex(digest);
}
function resolvePath(file) {
  const relative = (file.webkitRelativePath || '').replace(/^[^/]+\\//, '');
  const name = file.name;
  if (expectedFiles.some(function (entry) { return entry.path === relative; })) return relative;
  const basenameMatches = expectedFiles.filter(function (entry) {
    return entry.path === name || entry.path.endsWith('/' + name);
  });
  return basenameMatches.length === 1 ? basenameMatches[0].path : relative || name;
}
async function verifySelected(fileList) {
  const actual = {};
  for (const file of Array.from(fileList)) {
    actual[resolvePath(file)] = await sha256File(file);
  }
  const results = expectedFiles.map(function (entry) {
    const value = actual[entry.path];
    let status = 'missing';
    if (typeof value === 'string') status = value.toLowerCase() === entry.sha256.toLowerCase() ? 'pass' : 'fail';
    return { path: entry.path, status: status };
  });
  results.forEach(function (result) {
    const row = Array.from(document.querySelectorAll('tr[data-path]')).find(function (tr) {
      return tr.getAttribute('data-path') === result.path;
    });
    if (!row) return;
    const cell = row.querySelector('.status');
    cell.textContent = result.status === 'pass' ? 'Pass' : result.status === 'fail' ? 'Fail' : 'Missing';
    cell.className = 'status ' + result.status;
  });
}
function bindInput(id) {
  const input = document.getElementById(id);
  if (!input) return;
  input.addEventListener('change', function () {
    if (input.files) verifySelected(input.files);
  });
}
bindInput('files');
bindInput('folder');
</script>
</body>
</html>`;
}
