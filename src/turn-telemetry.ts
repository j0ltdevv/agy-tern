export interface TurnTelemetrySample {
  readonly turnNumber: number;
  readonly durationMs: number;
  readonly firstTokenMs?: number;
  readonly streamChars: number;
  readonly charsPerSec?: number;
  readonly outputTokens?: number;
  readonly thoughtTokens?: number;
  readonly tokensPerSec?: number;
  readonly tokensPerSecExact?: boolean;
  readonly contextPercent?: number;
  readonly completedAt: number;
}

export interface TurnTelemetrySummary {
  readonly count: number;
  readonly avgDurationSec: number;
  readonly maxDurationSec: number;
  readonly avgCharsPerSec?: number;
  readonly avgTokensPerSec?: number;
  readonly tokensPerSecExact?: boolean;
  readonly avgFirstTokenSec?: number;
  readonly durationSeries: readonly number[];
  readonly contextSeries: readonly number[];
  readonly labels: readonly string[];
}

export const MAX_TELEMETRY_SAMPLES = 24;

/** Estimate token count from streamed UTF-16 character length (~4 chars/token). */
export function estimateStreamTokens(chars: number): number {
  if (!Number.isFinite(chars) || chars <= 0) return 0;
  return Math.max(1, Math.round(chars / 4));
}

/** Compute rounded tokens/sec over the active streaming window (clamped >= 250ms). */
export function computeTokensPerSec(tokens: number, streamDurationMs: number): number | undefined {
  if (!Number.isFinite(tokens) || tokens <= 0 || !Number.isFinite(streamDurationMs)) return undefined;
  const clampedMs = Math.max(250, streamDurationMs);
  return Math.max(1, Math.round((tokens / clampedMs) * 1000));
}

export function appendTurnTelemetry(
  samples: readonly TurnTelemetrySample[],
  sample: TurnTelemetrySample,
  limit = MAX_TELEMETRY_SAMPLES,
): TurnTelemetrySample[] {
  const next = [...samples, sample];
  return next.length > limit ? next.slice(next.length - limit) : next;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function summarizeTurnTelemetry(samples: readonly TurnTelemetrySample[]): TurnTelemetrySummary | undefined {
  if (!samples.length) return undefined;
  const durationsSec = samples.map(s => round1(Math.max(0.1, s.durationMs / 1000)));
  const totalDur = durationsSec.reduce((sum, v) => sum + v, 0);
  const maxDurationSec = Math.max(...durationsSec);
  const rates = samples.map(s => s.charsPerSec).filter((v): v is number => typeof v === 'number' && v > 0);
  const tokSamples = samples.filter((s): s is TurnTelemetrySample & { tokensPerSec: number } =>
    typeof s.tokensPerSec === 'number' && s.tokensPerSec > 0);
  const firstTokens = samples.map(s => s.firstTokenMs).filter((v): v is number => typeof v === 'number' && v >= 0);
  const contextSeries = samples
    .map(s => s.contextPercent)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
    .map(v => Math.max(0, Math.min(100, Math.round(v))));

  return {
    count: samples.length,
    avgDurationSec: round1(totalDur / samples.length),
    maxDurationSec,
    ...(rates.length ? { avgCharsPerSec: Math.round(rates.reduce((a, b) => a + b, 0) / rates.length) } : {}),
    ...(tokSamples.length
      ? {
          avgTokensPerSec: Math.round(tokSamples.reduce((a, s) => a + s.tokensPerSec, 0) / tokSamples.length),
          tokensPerSecExact: tokSamples.every(s => s.tokensPerSecExact === true),
        }
      : {}),
    ...(firstTokens.length ? { avgFirstTokenSec: round1(firstTokens.reduce((a, b) => a + b, 0) / firstTokens.length / 1000) } : {}),
    durationSeries: durationsSec,
    contextSeries,
    labels: samples.map(s => `#${s.turnNumber}`),
  };
}

/** Merge sticky pinned context files with per-turn attached files without duplicates. */
export function mergePinnedAndAttachedFiles(
  pinnedFiles: readonly string[],
  attachedFiles: readonly string[],
): string[] {
  const merged: string[] = [];
  const seen = new Set<string>();
  for (const path of [...pinnedFiles, ...attachedFiles]) {
    const clean = path.trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    merged.push(clean);
  }
  return merged;
}
