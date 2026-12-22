export interface PerfSample {
  label: string;
  durationMs: number;
  ok: boolean;
  recordedAt: string;
}

export interface PerfDeps {
  nowMs?: () => number;
  nowIso?: () => string;
}

/**
 * Measures one operation (for example cold start, hashing or export time).
 * Device measurements are recorded manually from a real Android device; the
 * automated tests only check the measurement helper itself.
 */
export async function measureAsync<T>(
  label: string,
  run: () => Promise<T>,
  deps: PerfDeps = {},
): Promise<{ result: T | null; sample: PerfSample; error?: unknown }> {
  const nowMs = deps.nowMs ?? (() => Date.now());
  const nowIso = deps.nowIso ?? (() => new Date().toISOString());
  const started = nowMs();
  try {
    const result = await run();
    return {
      result,
      sample: {
        label,
        durationMs: Math.max(0, nowMs() - started),
        ok: true,
        recordedAt: nowIso(),
      },
    };
  } catch (error) {
    return {
      result: null,
      sample: {
        label,
        durationMs: Math.max(0, nowMs() - started),
        ok: false,
        recordedAt: nowIso(),
      },
      error,
    };
  }
}

export function measureSync<T>(
  label: string,
  run: () => T,
  deps: PerfDeps = {},
): { result: T | null; sample: PerfSample; error?: unknown } {
  const nowMs = deps.nowMs ?? (() => Date.now());
  const nowIso = deps.nowIso ?? (() => new Date().toISOString());
  const started = nowMs();
  try {
    const result = run();
    return {
      result,
      sample: { label, durationMs: Math.max(0, nowMs() - started), ok: true, recordedAt: nowIso() },
    };
  } catch (error) {
    return {
      result: null,
      sample: { label, durationMs: Math.max(0, nowMs() - started), ok: false, recordedAt: nowIso() },
      error,
    };
  }
}

export function formatPerfSummary(samples: PerfSample[]): string {
  if (samples.length === 0) {
    return 'No measurements recorded.';
  }
  return samples
    .map((sample) => `${sample.label}: ${sample.durationMs} ms (${sample.ok ? 'ok' : 'failed'}) at ${sample.recordedAt}`)
    .join('\n');
}
