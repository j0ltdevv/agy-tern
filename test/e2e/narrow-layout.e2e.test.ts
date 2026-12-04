import { afterEach, describe, expect, test } from 'bun:test';
import { resolve } from 'node:path';
import { createIsolatedEnv, type IsolatedEnv } from './harness/cli-runner';
import { TspHarness } from './harness/tsp-emulator';

const E2E_AGENT_PATH = resolve(import.meta.dir, 'fixtures/e2e-agent.ts');
const cleanups: Array<() => Promise<void>> = [];

afterEach(async () => {
  for (const fn of cleanups.splice(0).reverse()) {
    await fn().catch(() => {});
  }
});

describe('narrow width composer', () => {
  test('keeps the compact context button and the token rate at 50 columns', async () => {
    const iso: IsolatedEnv = await createIsolatedEnv({ prefix: 'agy-narrow-', seedFiles: { 'README.md': '# Demo\n' } });
    cleanups.push(() => iso.cleanup());
    const harness = await TspHarness.launch({
      agyPath: E2E_AGENT_PATH,
      isolatedEnv: iso,
      cols: 50,
      rows: 30,
      args: ['--max-fps', '40'],
      env: { AGY_E2E_STREAM_DELAY_MS: '40', AGY_E2E_STREAM_CHUNKS: '3' },
    });
    cleanups.push(async () => { await harness.close(); });
    await harness.waitForReady({ timeoutMs: 8_000 });

    harness.sendText('stream');
    harness.sendKey('enter');
    await harness.waitForText('Stream chunk 3/3', 'main', 6_000);
    await new Promise(r => setTimeout(r, 300));
    const rates = harness.findByKind('rate', 'dock');
    expect(rates).toHaveLength(1);
    expect(rates[0]?.p['unit']).toBe('tok/s');
    expect(harness.findByKind('meter', 'dock')).toHaveLength(0);
    const compactContext = harness.findByKind('button', 'dock').filter(node => /^\d+%$/.test(String(node.p['text'] ?? '')));
    expect(compactContext).toHaveLength(1);
  });
});
