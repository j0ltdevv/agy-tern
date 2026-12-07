import { afterEach, describe, expect, test } from 'bun:test';
import { resolve } from 'node:path';
import { KINDS } from '@stencil-hq/tern';
import { createIsolatedEnv, type IsolatedEnv } from './harness/cli-runner';
import { TspHarness } from './harness/tsp-emulator';

const E2E_AGENT_PATH = resolve(import.meta.dir, 'fixtures/e2e-agent.ts');
const cleanups: Array<() => Promise<void>> = [];

afterEach(async () => {
  for (const fn of cleanups.splice(0).reverse()) {
    await fn().catch(() => {});
  }
});

describe('agy-tern v1.0.0 cockpit native E2E', () => {
  test('handles atomic SendEvent, renders agent/stacktrace/json/web, doc review comments, and side sheet docking', async () => {
    const iso: IsolatedEnv = await createIsolatedEnv({
      prefix: 'agy-e2e-cockpit-',
      seedFiles: {
        'src/app.ts': 'export const ok = true;\n',
        'README.md': '# Cockpit Demo\n',
      },
    });
    cleanups.push(() => iso.cleanup());

    const harness = await TspHarness.launch({
      agyPath: E2E_AGENT_PATH,
      isolatedEnv: iso,
      cols: 120,
      rows: 40,
      kinds: [...KINDS, 'doc', 'web'],
    });
    cleanups.push(async () => { await harness.close(); });

    await harness.waitForReady({ timeoutMs: 8_000 });
    harness.assertWireInvariants();

    const draftNode = harness.findById('dock.shell.composer.line.draft');
    expect(draftNode?.p['sendable']).toBe(true);

    // Submit prompt via Tern's atomic SendEvent (`ev: 'send'`).
    harness.sendPromptEvent('dock.shell.composer.line.draft', 'cockpit-demo');

    await harness.waitForText('Cockpit Verification Plan', 'main', 8_000);
    await harness.waitForReady({ timeoutMs: 5_000 });

    // Verify native <agent> subagent card and <stacktrace> error output rendered.
    const agentCards = harness.findByKind('agent', 'main');
    expect(agentCards.length).toBeGreaterThanOrEqual(1);
    expect(agentCards[0]?.p['name']).toBe('Codebase Researcher');

    const stacktraces = harness.findByKind('stacktrace', 'main');
    expect(stacktraces.length).toBeGreaterThanOrEqual(1);
    expect(JSON.stringify(stacktraces[0]?.p)).toContain('TypeError');

    // Expand the completed JSON tool card and verify native foldable <json> tree renders.
    const jsonTool = harness.findByKind('tool', 'main').find(node => String(node.p['title'] ?? '').includes('Fetch config'));
    expect(jsonTool).toBeDefined();
    harness.sendAction(jsonTool!.id, 'toggle');
    const jsonNode = await harness.waitForNode(node => node.k === 'json', 4_000);
    expect(JSON.stringify(jsonNode.p['value'])).toContain('agy-tern');

    // Open embedded localhost <web> preview from the assistant message button.
    const webBtn = harness.findByKind('button', 'main').find(node => String(node.p['text'] ?? '').includes('Preview http://localhost:5173/dashboard'));
    expect(webBtn).toBeDefined();
    harness.sendAction(webBtn!.id, 'click');
    const webNode = await harness.waitForNode(node => node.k === 'web', 4_000);
    expect(webNode.p['url']).toBe('http://localhost:5173/dashboard');

    // Toggle persistent right-side sheet docking directly from the overlay header.
    const dockBtn = harness.findByKind('button', 'layer').find(node => node.p['text'] === 'Dock right');
    expect(dockBtn).toBeDefined();
    harness.sendAction(dockBtn!.id, 'click');
    await harness.waitForNode(
      node => node.k === 'overlay' && node.p['side'] === 'right' && node.p['variant'] === 'inset' && node.p['modal'] === false,
      4_000,
    );
    harness.sendKey('esc');
    const closeDeadline = Date.now() + 4_000;
    while (harness.findById('layer.panel') && Date.now() < closeDeadline) {
      await new Promise(resolveDelay => setTimeout(resolveDelay, 25));
    }
    expect(harness.findById('layer.panel')).toBeUndefined();

    // Open /doc review on latest assistant reply, send a native margin comment event, and verify comments array updates.
    harness.sendPromptEvent('dock.shell.composer.line.draft', '/doc');
    const docNode = await harness.waitForNode(node => node.k === 'doc', 5_000);
    expect(docNode.p['edit']).toBe(true);
    expect(docNode.p['comment']).toBe(true);

    harness.sendRawSurfaceEvent({
      ev: 'comment',
      id: docNode.id,
      quote: 'Review this plan',
      at: 64,
      note: 'Add rollback steps before shipping',
    });
    await harness.waitForNode(
      node => node.k === 'doc' && JSON.stringify(node.p['comments'] ?? []).includes('Add rollback steps before shipping'),
      4_000,
    );
    harness.assertWireInvariants();
  }, 20_000);

  test('launches cleanly in opt-in --native-chat inline mode with omp.session role', async () => {
    const iso: IsolatedEnv = await createIsolatedEnv({
      prefix: 'agy-e2e-native-chat-',
      seedFiles: { 'README.md': '# Inline Chat\n' },
    });
    cleanups.push(() => iso.cleanup());

    const harness = await TspHarness.launch({
      agyPath: E2E_AGENT_PATH,
      isolatedEnv: iso,
      cols: 120,
      rows: 40,
      args: ['--native-chat'],
    });
    cleanups.push(async () => { await harness.close(); });

    await harness.waitForReady({ timeoutMs: 8_000 });
    const surface = harness.getTree();
    expect(surface.mode).toBe('inline');
    expect(surface.role).toBe('omp.session');
    harness.assertWireInvariants();
  }, 15_000);

  test('supports sticky /pin-file across turns, inline <questions>, telemetry <chart> in /context, and /rewind picker', async () => {
    const iso: IsolatedEnv = await createIsolatedEnv({
      prefix: 'agy-e2e-v2-',
      seedFiles: {
        'src/app.ts': 'export const version = 2;\n',
        'README.md': '# V2 Demo\n',
      },
    });
    cleanups.push(() => iso.cleanup());

    const harness = await TspHarness.launch({
      agyPath: E2E_AGENT_PATH,
      isolatedEnv: iso,
      cols: 120,
      rows: 40,
      kinds: [...KINDS, 'doc', 'web'],
    });
    cleanups.push(async () => { await harness.close(); });

    await harness.waitForReady({ timeoutMs: 8_000 });

    // 1. Pin a sticky file via /pin-file and verify chip appears in composer.
    harness.sendPromptEvent('dock.shell.composer.line.draft', '/pin-file src/app.ts');
    const pinChip = await harness.waitForNode(
      node => node.k === 'attachment' && String(node.p['meta'] ?? '').includes('pinned sticky'),
      4_000,
    );
    expect(pinChip.p['name']).toBe('app.ts');

    // 2. Submit a turn that returns choice-based follow-up questions -> renders inline <questions> AND keeps sticky pin.
    harness.sendPromptEvent('dock.shell.composer.line.draft', 'followup-inline');
    const questionsNode = await harness.waitForNode(
      node => node.k === 'questions' && node.p['variant'] === 'inline',
      8_000,
    );
    await harness.waitForReady({ timeoutMs: 5_000 });
    expect(questionsNode.p['variant']).toBe('inline');

    // Sticky pinned file chip must still remain in composer after turn completes.
    const survivingPin = harness.findByKind('attachment', 'dock').find(node => String(node.p['meta'] ?? '').includes('pinned sticky'));
    expect(survivingPin).toBeDefined();

    // 2b. Submit a turn that returns exact ACP usage and verify live composer <rate> displays exact tok/s.
    harness.sendPromptEvent('dock.shell.composer.line.draft', 'usage-turn');
    await harness.waitForText('Counted with usage.', 'main', 8_000);
    await harness.waitForReady({ timeoutMs: 5_000 });
    const composerRateNode = await harness.waitForNode(
      node => node.k === 'rate' && node.p['role'] === 'agy.composer.rate' && node.p['unit'] === 'tok/s',
      5_000,
    );
    expect(Number(composerRateNode.p['value'])).toBeGreaterThan(0);

    // 3. Open /context and verify Sticky Pinned Files section + Turn Latency telemetry <chart kind="bars">.
    harness.sendPromptEvent('dock.shell.composer.line.draft', '/context');
    const chartNode = await harness.waitForNode(
      node => node.k === 'chart' && node.p['kind'] === 'bars',
      5_000,
    );
    expect(chartNode.p['unit']).toBe('s');
    await harness.waitForText('Sticky Pinned Files', 'layer', 3_000);
    await harness.waitForText('tok/s', 'layer', 3_000);
    harness.sendKey('esc');
    const closeDeadline = Date.now() + 4_000;
    while (harness.findById('layer.panel') && Date.now() < closeDeadline) {
      await new Promise(resolveDelay => setTimeout(resolveDelay, 25));
    }
    expect(harness.findById('layer.panel')).toBeUndefined();

    // 4. Open /rewind picker cleanly.
    harness.sendPromptEvent('dock.shell.composer.line.draft', '/rewind');
    const rewindPicker = await harness.waitForNode(
      node => node.k === 'picker' && String(node.p['title'] ?? '').includes('Turn checkpoints'),
      5_000,
    );
    expect(rewindPicker.p['title']).toContain('/rewind');
    harness.assertWireInvariants();
  }, 20_000);
});
