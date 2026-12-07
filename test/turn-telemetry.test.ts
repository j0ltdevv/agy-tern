import { describe, expect, test } from 'bun:test';
import {
  appendTurnTelemetry,
  computeTokensPerSec,
  estimateStreamTokens,
  mergePinnedAndAttachedFiles,
  summarizeTurnTelemetry,
} from '../src/turn-telemetry';

describe('turn-telemetry and pinned files', () => {
  test('estimates stream tokens and computes tokens/sec with 250ms floor', () => {
    expect(estimateStreamTokens(0)).toBe(0);
    expect(estimateStreamTokens(2)).toBe(1);
    expect(estimateStreamTokens(400)).toBe(100);
    expect(computeTokensPerSec(0, 1000)).toBeUndefined();
    expect(computeTokensPerSec(50, 100)).toBe(200);
    expect(computeTokensPerSec(92, 2000)).toBe(46);
  });

  test('records bounded samples and computes latency, exact/estimated tok/s, and context series', () => {
    let samples = appendTurnTelemetry([], {
      turnNumber: 1,
      durationMs: 2400,
      firstTokenMs: 500,
      streamChars: 240,
      charsPerSec: 120,
      outputTokens: 60,
      tokensPerSec: 30,
      tokensPerSecExact: true,
      contextPercent: 18,
      completedAt: 1000,
    }, 3);
    samples = appendTurnTelemetry(samples, {
      turnNumber: 2,
      durationMs: 4200,
      firstTokenMs: 900,
      streamChars: 420,
      charsPerSec: 140,
      outputTokens: 100,
      tokensPerSec: 50,
      tokensPerSecExact: true,
      contextPercent: 32,
      completedAt: 2000,
    }, 3);

    const summary = summarizeTurnTelemetry(samples);
    expect(summary).toBeDefined();
    expect(summary?.count).toBe(2);
    expect(summary?.avgDurationSec).toBe(3.3);
    expect(summary?.maxDurationSec).toBe(4.2);
    expect(summary?.avgCharsPerSec).toBe(130);
    expect(summary?.avgTokensPerSec).toBe(40);
    expect(summary?.tokensPerSecExact).toBe(true);
    expect(summary?.avgFirstTokenSec).toBe(0.7);
    expect(summary?.durationSeries).toEqual([2.4, 4.2]);
    expect(summary?.contextSeries).toEqual([18, 32]);
    expect(summary?.labels).toEqual(['#1', '#2']);

    const mixed = summarizeTurnTelemetry([
      ...samples,
      {
        turnNumber: 3,
        durationMs: 1000,
        streamChars: 160,
        tokensPerSec: 40,
        tokensPerSecExact: false,
        completedAt: 3000,
      },
    ]);
    expect(mixed?.avgTokensPerSec).toBe(40);
    expect(mixed?.tokensPerSecExact).toBe(false);
  });

  test('merges pinned and attached files without duplicates while preserving order', () => {
    expect(mergePinnedAndAttachedFiles(['AGENTS.md', 'src/ui.tsx'], ['src/ui.tsx', 'README.md'])).toEqual([
      'AGENTS.md',
      'src/ui.tsx',
      'README.md',
    ]);
  });
});
