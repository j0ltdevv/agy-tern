/** @jsxImportSource @stencil-hq/tern */
import type { JSX } from '@stencil-hq/tern';
import type { ToolStep, TranscriptEntry } from './model';
import type { LiveProcessInfo } from './task-monitor';
import { parseSubagentToolStep } from './subagents';
import { compactToolHeaderText, extractToolOutputText, summarizeToolCall } from './ui-format';

function formatDurationMs(ms: number): string {
  return ms < 1000 ? `${Math.round(ms)}ms` : `${(ms / 1000).toFixed(1)}s`;
}

export interface FleetTrayProps {
  readonly entries: readonly TranscriptEntry[];
  readonly sessionProcs: readonly LiveProcessInfo[];
  readonly cwd: string;
  readonly now: number;
  readonly busy: boolean;
  readonly peekRef: string | null;
  readonly showTape: boolean;
  readonly compact?: boolean;
  readonly onTogglePeek: (ref: string) => void;
  readonly onToggleTape: () => void;
  readonly onSteer: () => void;
  readonly onStop: () => void;
  readonly onKillProcess: (proc: LiveProcessInfo) => void;
}

interface TrayItem {
  readonly ref: string;
  readonly kind: 'agent' | 'job';
  readonly name: string;
  readonly status: 'running' | 'done' | 'failed' | 'queued' | 'stopped';
  readonly doing: string;
  readonly elapsedMs?: number;
  readonly tailLines: readonly { state: 'ok' | 'err' | 'run'; text: string }[];
  readonly proc?: LiveProcessInfo;
}

function mapToolStatus(status: ToolStep['call']['status']): TrayItem['status'] {
  if (status === 'in_progress') return 'running';
  if (status === 'completed') return 'done';
  if (status === 'failed') return 'failed';
  return 'queued';
}

function collectTrayItems(
  entries: readonly TranscriptEntry[],
  sessionProcs: readonly LiveProcessInfo[],
  now: number,
): TrayItem[] {
  const items: TrayItem[] = [];
  for (let i = entries.length - 1; i >= 0 && items.length < 6; i--) {
    const entry = entries[i];
    if (entry?.type !== 'tool') continue;
    const sub = parseSubagentToolStep(entry);
    if (!sub) continue;
    const status = mapToolStatus(entry.call.status);
    const elapsedMs = entry.startedAt !== undefined
      ? Math.max(0, (entry.endedAt ?? now) - entry.startedAt)
      : undefined;
    const outText = extractToolOutputText(entry.call.rawOutput);
    const tailLines: { state: 'ok' | 'err' | 'run'; text: string }[] = [
      { state: status === 'running' ? 'run' : status === 'failed' ? 'err' : 'ok', text: sub.task },
    ];
    if (outText) {
      tailLines.push({ state: status === 'failed' ? 'err' : 'ok', text: compactToolHeaderText(outText, 96) });
    }
    items.push({
      ref: entry.id,
      kind: 'agent',
      name: sub.name,
      status,
      doing: outText ? compactToolHeaderText(outText, 64) : sub.task,
      elapsedMs,
      tailLines,
    });
  }
  for (const proc of sessionProcs) {
    items.push({
      ref: `proc:${proc.pid}`,
      kind: 'job',
      name: `pid ${proc.pid}`,
      status: 'running',
      doing: compactToolHeaderText(proc.summary || proc.commandLine, 64),
      tailLines: [{ state: 'run', text: proc.commandLine }],
      proc,
    });
  }
  return items;
}

/** Native Tern `omp.tray` + `omp.tape` fleet strip for subagents and live child processes. */
export function FleetTray(props: FleetTrayProps): JSX.Element | null {
  const items = collectTrayItems(props.entries, props.sessionProcs, props.now);
  const recentTools = props.entries
    .filter((entry): entry is ToolStep => entry.type === 'tool')
    .slice(-8);

  if (items.length === 0 && !props.showTape) return null;

  const peekItem = props.peekRef ? items.find(item => item.ref === props.peekRef) : undefined;
  const hasRunning = items.some(item => item.status === 'running' || item.status === 'queued');

  return <col key="tray" role="omp.tray"
    {...({ quiet: !hasRunning, ...(props.peekRef ? { peek: props.peekRef } : {}) } as Record<string, unknown>)}
    gap="xs">
    <row gap="xs" align="center" wrap>
      {items.map(item => (
        <col key={`card:${item.ref}`} role="omp.tray.card"
          {...({ item: item.kind, ref: item.ref, status: item.status } as Record<string, unknown>)}
          gap="none">
          <row role="omp.tray.head" justify="between" align="center" gap="xs">
            <text role="omp.tray.name"><span s="strong">{item.name}</span></text>
            {item.elapsedMs !== undefined && (
              <text role="omp.tray.time"><span s="muted">{formatDurationMs(item.elapsedMs)}</span></text>
            )}
          </row>
          <text role="omp.tray.doing"><span s="muted">{item.doing}</span></text>
          <row role="omp.tray.acts" gap="xs" align="center">
            {!props.compact && <button size="sm" variant="quiet" onClick={() => props.onTogglePeek(item.ref)}>
              {props.peekRef === item.ref ? 'Hide' : 'Peek'}
            </button>}
            {!props.compact && item.kind === 'agent' && item.status === 'running' && props.busy && (
              <button size="sm" variant="quiet" onClick={props.onSteer}>Steer</button>
            )}
            {item.kind === 'agent' && item.status === 'running' && props.busy && (
              <button size="sm" variant="quiet" onClick={props.onStop}>Stop</button>
            )}
            {item.proc && (
              <button size="sm" variant="quiet" onClick={() => props.onKillProcess(item.proc!)}>Kill</button>
            )}
          </row>
        </col>
      ))}
      {!props.compact && recentTools.length > 0 && (
        <button key="tape-toggle" size="sm" variant="quiet" icon="activity"
          onClick={props.onToggleTape}>
          {props.showTape ? 'Hide tape' : 'Tape'}
        </button>
      )}
    </row>
    {!props.compact && peekItem && (
      <col key="peek" role="omp.tray.peek" {...({ ref: peekItem.ref } as Record<string, unknown>)} gap="xs">
        <row role="omp.tray.peek.head" justify="between" align="center" gap="xs">
          <text><span s="strong">{peekItem.name}</span></text>
          <button size="sm" variant="quiet" onClick={() => props.onTogglePeek(peekItem.ref)}>Close</button>
        </row>
        <col role="omp.tray.tail" gap="none">
          {peekItem.tailLines.map((line, idx) => (
            <row key={`ev-${idx}`} role="omp.tray.ev" {...({ state: line.state } as Record<string, unknown>)}>
              <text><span s={line.state === 'err' ? 'error' : 'muted'}>{line.text}</span></text>
            </row>
          ))}
        </col>
      </col>
    )}
    {!props.compact && props.showTape && recentTools.length > 0 && (
      <col key="tape" role="omp.tape" gap="xs">
        <row gap="xs" wrap align="center">
          {recentTools.map(tool => {
            const summary = summarizeToolCall(tool.call, props.cwd);
            const dur = tool.startedAt !== undefined
              ? formatDurationMs(Math.max(0, (tool.endedAt ?? props.now) - tool.startedAt))
              : '';
            const tone = tool.call.status === 'failed' ? 'error' : tool.call.status === 'in_progress' ? 'accent' : 'muted';
            return (
              <text key={`span-${tool.id}`}>
                <span s={tone}>{`${summary.name}${dur ? ` (${dur})` : ''}`}</span>
              </text>
            );
          })}
        </row>
      </col>
    )}
  </col>;
}
