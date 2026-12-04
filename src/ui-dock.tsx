/** @jsxImportSource @stencil-hq/tern */
import type { JSX, NodeJson } from '@stencil-hq/tern';
import type { PermissionOption, ToolCallUpdate } from '@agentclientprotocol/sdk';
import type { AgentMetadata, AgentSession, PermissionPrompt } from './contracts';
import type { TranscriptEntry } from './model';
import type { DiffMode } from './prefs';
import type { QueuedPrompt } from './session-state';
import type { LiveProcessInfo } from './task-monitor';
import type { ResponsiveLayout, ToolSummary } from './ui-format';
import { ToolBody, type InspectTarget } from './transcript-view';

export interface WelcomeEmptyStateProps {
  readonly useNativeChat: boolean;
  readonly compactEmpty: boolean;
  readonly workspaceName?: string;
  readonly agent: AgentSession | undefined;
  readonly disconnected: boolean;
  readonly permission: PermissionPrompt | undefined;
  readonly connectionLabel: string;
  readonly hudAgeMs: number;
  readonly antigravityLogoBlob?: string;
  readonly rowsNow: number;
  readonly hideSuggestions?: boolean;
  readonly onOpenSettings: () => void;
  readonly onOpenSessions: () => void;
  readonly onOpenChanges: () => void;
  readonly onSubmitExplain: () => void;
  readonly onReconnect?: () => void;
  readonly onOpenAccount?: () => void;
}

export function WelcomeEmptyState(props: WelcomeEmptyStateProps): JSX.Element {
  const connecting = !props.agent && !props.disconnected;
  const showIntroStage = props.rowsNow >= 14;
  const heroTitle = props.agent
    ? (props.workspaceName ? `Antigravity · ${props.workspaceName}` : 'Antigravity')
    : props.disconnected
      ? 'Antigravity unavailable'
      : 'Antigravity';
  return <col key="empty-wrap"
    role={connecting ? 'agy.welcome.connecting' : 'agy.welcome'}
    {...(props.useNativeChat ? ({ chatPart: 'welcome' } as Record<string, unknown>) : {})}
    gap={props.compactEmpty ? 'sm' : 'md'} align="center">
    {showIntroStage && <row key="intro-burst" role="agy.welcome.burst" aria="Antigravity startup wave">
      <spacer size="lg" />
    </row>}
    {showIntroStage && <row key="intro-sky" role="agy.welcome.sky" align="center" justify="center" aria="Antigravity startup horizon">
      <spacer size="lg" />
    </row>}
    {showIntroStage && props.antigravityLogoBlob && <avatar key="agy-brand" role="agy.brand.avatar" variant="square" size="lg"
      blob={props.antigravityLogoBlob} text="AG" seed="antigravity" title="Antigravity (agy acp)" />}
    {showIntroStage && <row key="intro-flux" role="agy.welcome.flux" align="center" justify="center" aria="Antigravity status filament">
      <spacer size="xs" />
    </row>}
    {showIntroStage && <text key="intro-title" role="agy.welcome.title">
      <span s="strong">{heroTitle}</span>
    </text>}
    {connecting && <row key="startup-progress" role="agy.welcome.progress" gap="sm" align="center">
      <spinner style="starburst" />
      <shimmer mode="kitt" text={props.connectionLabel} />
      <elapsed age={props.hudAgeMs} />
    </row>}
    <empty icon={showIntroStage ? (props.antigravityLogoBlob ? undefined : 'tern') : undefined}
      title={props.agent ? 'Ask Antigravity about this project' : props.disconnected ? 'Connection closed' : 'Preparing workspace session'}
      text={props.compactEmpty || props.hideSuggestions
        ? (props.agent ? 'Type / for commands or @ to attach files, directories, and images.' : props.disconnected ? 'Reconnect or open /account to sign in.' : props.connectionLabel)
        : (props.agent
          ? 'Type / for commands or @ to attach files, directories, and images (including gitignored entries). Thoughts, diffs, and one-time approvals appear here.'
          : props.disconnected
            ? 'Reconnect to restart the official agy ACP session, or open /account to check sign-in.'
            : 'Initializing ACP subprocess, verifying shared agy authentication, and opening session...')} />
    {props.disconnected && (props.onReconnect || props.onOpenAccount) && <row key="reconnect-actions" gap="sm" align="center">
      {props.onReconnect && <button size="sm" variant="primary" icon="repeat" onClick={props.onReconnect}>Reconnect</button>}
      {props.onOpenAccount && <button size="sm" variant="quiet" icon="user" onClick={props.onOpenAccount}>Account</button>}
    </row>}
    {props.agent && !props.disconnected && !props.permission && !props.hideSuggestions && props.rowsNow >= 20 && <suggestions variant="chips"
      items={[
        { id: 'explain', text: 'Summarize this project structure', icon: 'compass' },
        { id: 'changes', text: 'Review /changes', icon: 'diff' },
        { id: 'settings', text: 'Open /settings', icon: 'settings' },
        { id: 'sessions', text: 'Open /sessions', icon: 'history' },
      ]}
      onActivate={event => {
        if (event.item === 'settings') props.onOpenSettings();
        else if (event.item === 'sessions') props.onOpenSessions();
        else if (event.item === 'changes') props.onOpenChanges();
        else if (event.item === 'explain') props.onSubmitExplain();
      }} />}
  </col>;
}

export interface SessionTabsBarProps {
  readonly openSessionTabs: readonly string[];
  readonly activeSessionId: string;
  readonly sessionTitle: (id: string) => string;
  readonly canCreateNew: boolean;
  readonly onSwitchTab: (id: string) => void;
  readonly onNewConversation: () => void;
}

export function SessionTabsBar(props: SessionTabsBarProps): JSX.Element {
  return <row key="session-tabs" role="agy.tabs" gap="xs" align="center" wrap>
    {props.openSessionTabs.map((tabId, idx) => {
      const active = tabId === props.activeSessionId;
      const label = props.sessionTitle(tabId);
      const short = label.length > 20 ? `${label.slice(0, 17)}...` : label;
      return <button key={`tab-${tabId}`} size="sm" variant={active ? 'default' : 'quiet'}
        icon={active ? 'chat' : undefined}
        title={`Switch to session "${label}" (Alt+${idx + 1} / Ctrl+Tab)`}
        onClick={() => props.onSwitchTab(tabId)}>
        {`${idx + 1}. ${short}`}
      </button>;
    })}
    <button key="tab-new" size="sm" variant="quiet" icon="plus" title="Start new session (/new)"
      disabled={!props.canCreateNew && 'Wait until current turn finishes'}
      onClick={props.onNewConversation}>New</button>
  </row>;
}

export interface WorkingHudRowProps {
  readonly busy: boolean;
  readonly cancelling: boolean;
  readonly startupBusy: boolean;
  readonly startupLabel: string;
  readonly activeToolsCount: number;
  readonly sessionProcs: readonly LiveProcessInfo[];
  readonly primarySessionProc?: LiveProcessInfo;
  readonly liveTaskLabel: string;
  readonly streamRate?: number;
  readonly hudAgeMs: number;
  readonly activeSubagentCount: number;
  readonly hudInspectTarget?: { toolCallId?: string; pid?: number };
  readonly activePlan?: Extract<TranscriptEntry, { type: 'plan' }>;
  readonly planSummary?: { done: number; total: number };
  readonly showComposerBar: boolean;
  readonly contextUsage?: { percent: number; summary: string };
  readonly metadata: AgentMetadata;
  readonly contextHovercard?: NodeJson;
  readonly onInspectTask: (target: { toolCallId?: string; pid?: number }) => void;
  readonly onOpenTasks: () => void;
  readonly onStop: () => void;
  readonly onKillProcess: (proc: LiveProcessInfo) => void;
  readonly onOpenUsage: () => void;
}

export function WorkingHudRow(props: WorkingHudRowProps): JSX.Element {
  return <row key="hud" role="omp.working" {...({ chatPart: 'working' } as Record<string, unknown>)} justify="between" align="center" gap="sm" wrap>
    <row gap="sm" align="center" wrap>
      {(props.busy || props.activeToolsCount > 0 || props.sessionProcs.length > 0) ? <row key="live-turn" gap="sm" align="center" wrap>
        <spinner style="starburst" />
        <shimmer mode="kitt" text={props.liveTaskLabel} />
        {props.streamRate !== undefined && <rate key="stream-rate" value={props.streamRate} unit="tok/s" />}
        <elapsed age={props.hudAgeMs} />
        {props.activeSubagentCount > 0 && <badge key="subagents-badge" tone="info">
          {`${props.activeSubagentCount} subagent${props.activeSubagentCount === 1 ? '' : 's'}`}
        </badge>}
        {props.hudInspectTarget && <button size="sm" variant="quiet" onClick={() => props.onInspectTask(props.hudInspectTarget!)}>Live output</button>}
        <button size="sm" variant="quiet" onClick={props.onOpenTasks}>{props.sessionProcs.length ? `Tasks (${props.sessionProcs.length})` : 'Tasks'}</button>
        {props.busy
          ? <button role="agy.hud.stop" size="sm" variant="danger" disabled={props.cancelling && 'Cancellation requested'} onClick={props.onStop}>
            {props.cancelling ? 'Stopping...' : 'Stop'}
          </button>
          : props.primarySessionProc && <button size="sm" variant="danger" onClick={() => props.onKillProcess(props.primarySessionProc!)}>
            {`Kill PID ${props.primarySessionProc.pid}`}
          </button>}
      </row> : props.startupBusy && <row key="startup-hud" gap="sm" align="center" wrap>
        <spinner style="orbit" />
        <shimmer mode="classic" text={props.startupLabel} />
        <elapsed age={props.hudAgeMs} />
      </row>}
      {props.activePlan && props.planSummary && <checklist key="plan-hud" mode="hud"
        note={`${props.planSummary.done}/${props.planSummary.total}`}
        phases={[{ title: 'Tasks', items: props.activePlan.entries.map((item, index) => ({
          id: String(index), text: item.content,
          status: item.status === 'in_progress' ? 'active' : item.status === 'completed' ? 'done' : 'pending',
        })) }]} />}
    </row>
    {!props.showComposerBar && props.contextUsage && <meter key="context" style="bar" size="sm"
      value={props.contextUsage.percent / 100}
      thresholds={{ warn: 0.75, bad: 0.9 }}
      label={props.contextUsage.summary}
      title={`Session context: ${props.metadata.usage?.used.toLocaleString()} / ${props.metadata.usage?.size.toLocaleString()} tokens (click for /usage)`}
      hovercard={props.contextHovercard}
      onClick={props.onOpenUsage} />}
  </row>;
}

export interface ApprovalToolCardProps {
  readonly permission: PermissionPrompt;
  readonly permissions: readonly PermissionPrompt[];
  readonly approvalCall: ToolCallUpdate;
  readonly approvalSummary: ToolSummary;
  readonly cwd: string;
  readonly diffMode: DiffMode;
  readonly layout: ResponsiveLayout;
  readonly offered: readonly PermissionOption[];
  readonly selectedChoice?: PermissionOption;
  readonly firstDeny?: PermissionOption;
  readonly pathExists: (targetPath: string) => boolean;
  readonly getBlob: (key: string, data: string, mimeType: string) => string | undefined;
  readonly onInspect: (title: string, target: InspectTarget, subtitle?: string) => void;
  readonly onOpenSplit: (path: string, line?: number) => void;
  readonly onCopy: (text: string) => void;
  readonly onAnswer: (permission: PermissionPrompt, optionId: string | null) => void;
}

export function ApprovalToolCard(props: ApprovalToolCardProps): JSX.Element {
  return <tool key={`approval-${props.permission.id}`}
    title={props.approvalSummary.title}
    name={props.approvalSummary.name}
    target={props.approvalSummary.target}
    targetKind={props.approvalSummary.targetKind}
    status="ask" note="Approval required">
    <text>Choose a one-time permission for this tool. Tab selects a choice; Ctrl+Y allows, Ctrl+N denies. Enter never approves.</text>
    <scroll bar="always" max={{ h: props.layout.approvalBodyMaxH }}>
      <ToolBody call={props.approvalCall} cwd={props.cwd} showRawInput={props.approvalSummary.showRawInput}
        fullCommand={props.approvalSummary.fullCommand} diffMode={props.diffMode}
        pathExists={props.pathExists} getBlob={props.getBlob} onInspect={props.onInspect}
        onOpenSplit={props.onOpenSplit} onCopy={props.onCopy} />
    </scroll>
    <buttons variant="toolbar" label="One-time permission choices">
      {props.offered.map(option => <button key={option.optionId} on={option === props.selectedChoice}
        variant={option === props.selectedChoice && option.kind === 'allow_once' ? 'primary' : 'default'}
        keys={option === props.selectedChoice ? ['ctrl', option.kind === 'allow_once' ? 'y' : 'n'] : undefined}
        onClick={() => props.onAnswer(props.permission, option.optionId)}>{option.name}</button>)}
      {!props.firstDeny && <button keys={['ctrl', 'n']} onClick={() => props.onAnswer(props.permission, null)}>Cancel request</button>}
    </buttons>
    {props.permissions.length > 1 && <text wrap="char"><span s="muted">Queued: {props.permissions.slice(1).map(next =>
      next.request.toolCall.title ?? next.request.toolCall.toolCallId).join('; ')}</span></text>}
  </tool>;
}

export interface QueuedPromptsListProps {
  readonly queuedPrompts: readonly QueuedPrompt[];
  readonly canSendQueueHead: boolean;
  readonly onSendHead: () => void;
  readonly onEditAt: (idx: number) => void;
  readonly onDropAt: (idx: number) => void;
  readonly onManage: () => void;
}

export function QueuedPromptsList(props: QueuedPromptsListProps): JSX.Element {
  return <col key="queue" role="omp.queue" {...({ chatPart: 'queue' } as Record<string, unknown>)} gap="xs">
    {props.queuedPrompts.map((item, idx) => {
      const label = item.text.trim().replace(/\s+/g, ' ');
      const preview = label.length > 64 ? `${label.slice(0, 61)}...` : (label || `${item.images.length} image(s)`);
      const metaParts = [
        ...(item.files.length ? [`${item.files.length} file${item.files.length === 1 ? '' : 's'}`] : []),
        ...(item.dirs.length ? [`${item.dirs.length} dir${item.dirs.length === 1 ? '' : 's'}`] : []),
        ...(item.images.length ? [`${item.images.length} image${item.images.length === 1 ? '' : 's'}`] : []),
      ];
      return <row key={item.id} role="omp.queue.item" justify="between" align="center" gap="sm">
        <text wrap="char">
          <span s="accent">Queued #{idx + 1}</span>
          <span>: {preview}</span>
          {metaParts.length > 0 && <span s="muted"> ({metaParts.join(', ')})</span>}
        </text>
        <row gap="xs">
          {idx === 0 && props.canSendQueueHead && <button size="sm" variant="primary" onClick={props.onSendHead}>Send</button>}
          <button size="sm" variant="quiet" onClick={() => props.onEditAt(idx)}>Edit</button>
          <button size="sm" variant="quiet" onClick={() => props.onDropAt(idx)}>Drop</button>
          {idx === 0 && props.queuedPrompts.length > 1 && <button size="sm" variant="quiet" onClick={props.onManage}>Manage</button>}
        </row>
      </row>;
    })}
  </col>;
}
