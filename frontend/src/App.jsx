Warning: truncated output (original token count: 20366)
Total output lines: 649

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity, AlertTriangle, ArrowRight, ArrowUpRight, Bell, Bookmark, Check, ChevronDown,
  CircleAlert, CircleHelp, FileText, GitBranch, GitFork, Github, LayoutDashboard,
  LogOut, Moon, Play, RefreshCw, Settings, Shield, ShieldCheck, Sparkles, Sun,
  Workflow,
} from 'lucide-react';
import { api, API_BASE_URL } from './lib/api.js';
import { createEvidenceReportMarkdown } from './lib/report.js';

const pages = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'repositories', label: 'Repositories', icon: GitFork },
  { id: 'impact', label: 'Impact Analysis', icon: GitBranch },
  { id: 'test-runs', label: 'Test Runs', icon: Play },
  { id: 'failures', label: 'Failure Insights', icon: CircleAlert },
  { id: 'reports', label: 'Reports', icon: FileText },
  { id: 'baselines', label: 'Baselines', icon: Bookmark },
  { id: 'settings', label: 'Settings', icon: Settings },
];

function Brand() {
  return <div className="brand"><span className="brand-mark"><ShieldCheck size={21} strokeWidth={2.3} /></span><span className="brand-name">API Sentinel</span></div>;
}

function ThemeToggle({ theme, onToggle, compact = false }) {
  const nextTheme = theme === 'light' ? 'dark' : 'light';
  const Icon = nextTheme === 'dark' ? Moon : Sun;
  return <button className={`theme-toggle ${compact ? 'theme-toggle-compact' : ''}`} onClick={onToggle} aria-label={`Switch to ${nextTheme} mode`} title={`Switch to ${nextTheme} mode`}><Icon size={16} /><span>{compact ? '' : `${nextTheme[0].toUpperCase()}${nextTheme.slice(1)} mode`}</span></button>;
}

function NotificationCenter({ onOpenSettings }) {
  const [data, setData] = useState({ notifications: [], unreadCount: 0 });
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const containerRef = useRef(null);

  const refresh = useCallback(async () => {
    try {
      const result = await api.workspaceSettings();
      setData({ notifications: result.notifications || [], unreadCount: result.unreadCount || 0 });
      setError('');
    } catch (refreshError) {
      setError(refreshError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const timer = window.setInterval(refresh, 30000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  useEffect(() => {
    if (!open) return undefined;
    function dismiss(event) {
      if (event.type === 'keydown' && event.key === 'Escape') setOpen(false);
      if (event.type === 'pointerdown' && !containerRef.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', dismiss);
    };
  }, [open]);

  async function markRead(notificationId) {
    setBusy(notificationId);
    try {
      const { notification } = await api.markNotificationRead(notificationId);
      setData((current) => ({
        ...current,
        notifications: current.notifications.map((item) => item.id === notificationId ? notification : item),
        unreadCount: Math.max(0, current.unreadCount - 1),
      }));
      setError('');
    } catch (markError) { setError(markError.message); }
    finally { setBusy(''); }
  }

  async function markAllRead() {
    setBusy('all');
    try {
      await api.markAllNotificationsRead();
      setData((current) => ({
        ...current,
        notifications: current.notifications.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() })),
        unreadCount: 0,
      }));
      setError('');
    } catch (markError) { setError(markError.message); }
    finally { setBusy(''); }
  }

  const latest = data.notifications.slice(0, 6);
  return <div className="notification-center" ref={containerRef}>
    <button className="notification-trigger" type="button" aria-label={data.unreadCount ? `Notifications, ${data.unreadCount} unread` : 'Notifications'} aria-expanded={open} aria-haspopup="dialog" onClick={() => { setOpen((value) => !value); if (!open) refresh(); }}>
      <Bell size={17} />{data.unreadCount > 0 && <span className="notification-trigger-count">{data.unreadCount > 99 ? '99+' : data.unreadCount}</span>}
    </button>
    {open && <section className="notification-popover" role="dialog" aria-label="Notifications">
      <div className="notification-popover-heading"><div><h2>Notifications</h2><p>{data.unreadCount ? `${data.unreadCount} unread` : 'You’re all caught up'}</p></div><div className="notification-popover-actions">{data.unreadCount > 0 && <button type="button" className="notification-text-button" onClick={markAllRead} disabled={busy !== ''}>{busy === 'all' ? 'Updating…' : 'Mark all read'}</button>}<button type="button" className="notification-close" aria-label="Close notifications" onClick={() => setOpen(false)}>×</button></div></div>
      {error && <div className="notification-popover-error" role="alert">{error}</div>}
      {loading ? <div className="notification-popover-empty"><span className="spinner" />Loading notifications…</div> : latest.length ? <div className="notification-popover-list">{latest.map((item) => <article className={`notification-popover-item ${item.readAt ? '' : 'unread'}`} key={item.id}>
        <div className={`notification-status-mark ${item.type === 'run_succeeded' ? 'success' : 'failure'}`}>{item.type === 'run_succeeded' ? <Check size={13} /> : <CircleAlert size={13} />}</div>
        <div className="notification-popover-copy"><div className="notification-popover-title-row"><b>{item.title}</b>{!item.readAt && <span className="notification-unread-dot" aria-label="Unread" />}</div><p>{item.repositoryName} · {item.message}</p><time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time>{item.workflowUrl && <a href={item.workflowUrl} target="_blank" rel="noreferrer">Open GitHub Actions <ArrowUpRight size={11} /></a>}</div>
        {!item.readAt && <button type="button" className="notification-mark-button" aria-label={`Mark ${item.title} as read`} title="Mark as read" disabled={busy !== ''} onClick={() => markRead(item.id)}>{busy === item.id ? '…' : <Check size={14} />}</button>}
      </article>)}</div> : <div className="notification-popover-empty">{error ? 'Notifications could not be loaded.' : 'Run notifications will appear here when enabled in Settings.'}</div>}
      <button type="button" className="notification-settings-link" onClick={() => { setOpen(false); onOpenSettings(); }}>Notification settings <ArrowRight size={13} /></button>
    </section>}
  </div>;
}

function PageHeader({ page, theme, onToggleTheme, action, onOpenSettings }) {
  const current = pages.find((item) => item.id === page) || pages[0];
  const descriptions = {
    overview: 'Your connected repositories and latest analysis at a glance.',
    repositories: 'Connected GitHub repositories, monitored branches and source analysis.',
    impact: 'Changed files, affected endpoints and the evidence behind each mapping.',
    'test-runs': 'Execution history, selected tests and run configuration.',
    failures: 'Related failures grouped to make investigation easier.',
    reports: 'Evidence-backed summaries for repository analyses and test runs.',
    baselines: 'Approved response baselines, versions, and behavior comparisons.',
    settings: 'Account, appearance and workspace preferences.',
  };
  return <header className="page-header"><div><div className="page-eyebrow">API SENTINEL <span>/</span> WORKSPACE</div><h1>{current.label}</h1><p>{descriptions[page] || descriptions.overview}</p></div><div className="page-header-actions">{action}<NotificationCenter onOpenSettings={onOpenSettings} /><ThemeToggle theme={theme} onToggle={onToggleTheme} compact /></div></header>;
}

function SignIn({ error, theme, onToggleTheme }) {
  return <main className="login-page" data-theme={theme}><nav className="login-nav"><Brand /><div className="login-nav-actions"><ThemeToggle theme={theme} onToggle={onToggleTheme} /><a className="nav-link" href="https://github.com" target="_blank" rel="noreferrer">GitHub <ArrowUpRight size={14} /></a></div></nav><section className="login-content"><div className="login-copy"><div className="login-eyebrow"><span className="pulse-dot" /> INTELLIGENT API REGRESSION TESTING</div><h1>Ship changes.<br /><span>Know what broke.</span></h1><p className="login-lead">API Sentinel maps code changes to the endpoints and tests they can affect, so your team can focus on the signal.</p><div className="benefit-list"><div><span className="benefit-icon"><GitBranch size={17} /></span><span><b>Understand impact</b><small>Connect source changes to API endpoints.</small></span></div><div><span className="benefit-icon"><Workflow size={17} /></span><span><b>Run the right tests</b><small>Spend less time waiting for feedback.</small></span></div><div><span className="benefit-icon"><Shield size={17} /></span><span><b>Catch behavior changes</b><small>Compare results against approved baselines.</small></span></div></div></div><div className="auth-card"><div className="auth-card-top"><span className="github-avatar"><Github size={23} /></span><span className="secure-pill"><i /> Secure sign in</span></div><h2>Welcome to Sentinel</h2><p>Sign in with GitHub to get started with your API quality workspace.</p>{error && <div className="alert" role="alert">{error}</div>}<a className="github-button" href={`${API_BASE_URL}/api/v1/auth/github`}><Github size={18} /> Continue with GitHub <ArrowUpRight size={15} /></a><div className="auth-divider"><span /><small>YOUR ACCOUNT, YOUR REPOSITORIES</small><span /></div><div className="trust-row"><ShieldCheck size={15} /> Access is limited to repositories you authorize.</div></div></section><footer className="login-footer"><span>© 2026 API Sentinel</span><span>Built for confident releases <Sparkles size={13} /></span></footer></main>;
}

function MetricCard({ label, value, note, icon: Icon, tone = '' }) {
  return <article className="metric-card"><div className="metric-label">{label}<Icon size={17} className="metric-icon" /></div><strong className={`metric-value ${tone}`}>{value}</strong><span className="metric-note">{note}</span></article>;
}

function StatusPill({ children, tone = 'neutral' }) {
  return <span className={`status-pill status-${tone}`}><i />{children}</span>;
}

function analysisOptionLabel(analysis) {
  return `${analysis.commitRef} · ${analysis.commitSha.slice(0, 8)} · ${new Date(analysis.createdAt).toLocaleString()}`;
}

function controllerSourceReferences(endpoint) {
  return (endpoint.controllerFiles || []).flatMap((path) => {
    const locations = (endpoint.controllerLocations || []).filter((location) => location.path === path);
    return locations.length
      ? locations.map((location) => `${path}:${location.line ?? 'line unavailable'}${location.symbol ? ` (${location.symbol})` : ''}`)
      : [`${path} (line unavailable)`];
  });
}

function AnalysisPanel({ repository }) {
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState(false);
  const refresh = useCallback(() => {
    let active = true;
    setLoading(true);
    api.latestAnalysis(repository.id).then(({ analysis: result }) => { if (active) setAnalysis(result); })
      .catch((err) => { if (active) { setAnalysis(null); if (!err.message.includes('has not been analyzed')) setError(err.message); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [repository.id]);
  useEffect(() => refresh(), [refresh]);
  async function analyze() {
    setRunning(true); setError('');
    try { const { analysis: result } = await api.analyzeRepository(repository.id); setAnalysis(result); setExpanded(true); }
    catch (err) { setError(err.message); }
    finally { setRunning(false); }
  }
  return <section className="panel analysis-panel"><div className="panel-heading"><div><div className="panel-kicker"><Sparkles size={14} /> REPOSITORY ANALYSIS</div><h2>{analysis ? `Commit ${analysis.commitSha.slice(0, 8)}` : 'Source discovery'}</h2><p>{analysis ? `Selected branch ${analysis.commitRef} · ${analysis.status} analysis` : 'Inspect the selected branch at its latest commit.'}</p></div><button className="button button-primary" onClick={analyze} disabled={running || loading}><Sparkles size={15} />{running ? 'Analyzing…' : analysis ? 'Analyze latest commit' : 'Analyze repository'}</button></div>
    {error && <div className="inline-alert" role="alert">{error}</div>}
    {loading && <div className="loading-row"><span className="spinner" /> Loading saved analysis…</div>}
    {!loading && !analysis && !error && <div className="empty-inline"><ShieldCheck size={18} /><span>No analysis yet. Run an analysis to discover endpoints, source relationships and tests.</span></div>}
    {analysis && <><div className="analysis-metrics">{[['Discovered endpoints', analysis.summary.endpoints], ['Source files', analysis.summary.sourceFiles], ['Test files', analysis.summary.testFiles], ['Source relationships', analysis.summary.dependencies]].map(([label, value]) => <div key={label}><strong>{value}</strong><span>{label}</span></div>)}</div><button className="link-button" onClick={() => setExpanded((value) => !value)}>{expanded ? 'Hide details' : 'View analysis details'} <ChevronDown size={15} className={expanded ? 'rotate-icon' : ''} /></button>
      {expanded && <div className="analysis-details"><div className="analysis-meta"><div className="section-heading"><div><h3>Project inspection</h3><p>{analysis.project.name || 'Node.js project'}</p></div><StatusPill tone={analysis.status === 'completed' ? 'success' : 'warning'}>{analysis.status}</StatusPill></div><div className="fact-grid"><span>Package manager <b>{analysis.project.packageManager}</b></span><span>Package directory <b>{analysis.project.packageDirectory || '.'}</b></span><span>Jest <b>{analysis.project.jestDetected ? 'Detected' : 'Not detected'}</b></span><span>Vitest <b>{analysis.project.vitestDetected ? 'Detected' : 'Not detected'}</b></span><span>Supertest <b>{analysis.project.supertestDetected ? 'Detected' : 'Not detected'}</b></span><span>Entry points <b>{analysis.project.entryPoints.join(', ') || 'Not identified'}</b></span><span>Test framework <b>{analysis.project.testFramework || 'Not identified'}</b></span><span>Test config <b>{[...(analysis.project.jestConfigFiles || []), ...(analysis.project.vitestConfigFiles || [])].join(', ') || 'Not identified'}</b></span></div>{Object.keys(analysis.project.scripts || {}).length > 0 && <div className="script-list"><h4>Package scripts</h4>{Object.entries(analysis.project.scripts).slice(0, 20).map(([name, command]) => <div key={name}><code>{name}</code><code>{command}</code></div>)}</div>}</div>
        <div className="section-heading analysis-subheading"><div><h3>Discovered endpoints</h3><p>{analysis.summary.unmappedEndpoints} without a statically matched test</p></div><span>{analysis.endpoints.length}</span></div>
        {analysis.endpoints.length ? <div className="endpoint-list">{analysis.endpoints.map((endpoint) => { const controllerRefs = controllerSourceReferences(endpoint); return <article className="endpoint-row" key={endpoint.id}><div className="endpoint-main"><span className={`method-tag method-${endpoint.method.toLowerCase()}`}>{endpoint.method}</span><code>{endpoint.path}</code><StatusPill tone={endpoint.confidence === 'high' ? 'success' : endpoint.confidence === 'medium' ? 'warning' : 'danger'}>{endpoint.confidence} confidence</StatusPill></div><p>{endpoint.routeFile}:{endpoint.line ?? 'line unavailable'}{controllerRefs.length ? ` · ${controllerRefs.join(', ')}` : ''}</p>{endpoint.middlewareNames.length > 0 && <p>Middleware: {endpoint.middlewareNames.join(', ')}</p>}{endpoint.tests.length > 0 && <p>Matched tests: {endpoint.tests.map((test) => test.file).join(', ')}</p>}{endpoint.unsupportedReasons.map((reason) => <p className="warning-copy" key={reason}>{reason}</p>)}</article>; })}</div> : <div className="empty-inline">No statically identifiable Express routes were found.</div>}
        <div className="analysis-columns"><section><div className="section-heading"><div><h3>Source relationships</h3><p>Static import and call evidence</p></div><span>{analysis.dependencies.length}</span></div>{analysis.dependencies.length ? <ul className="relationship-list">{analysis.dependencies.slice(0, 80).map((edge, index) => <li key={`${edge.from}-${edge.to}-${edge.type}-${index}`}><code>{edge.from}</code><span>{edge.type.replaceAll('_', ' ')}</span><code>{edge.to}</code></li>)}</ul> : <p className="muted-copy">No local source relationships were identified.</p>}</section><section><div className="section-heading"><div><h3>Discovered tests</h3><p>Static Jest and Supertest discovery</p></div><span>{analysis.testFiles.length}</span></div>{analysis.testFiles.length ? <ul className="test-list">{analysis.testFiles.map((test) => <li key={test.path}><b>{test.path}</b><span>{test.framework}{test.hasSupertest ? ' · Supertest' : ''} · {test.cases.length} cases</span>{test.suites.slice(0, 4).map((suite) => <small key={suite}>{suite}</small>)}{test.cases.slice(0, 8).map((testCase) => <small key={testCase}>↳ {testCase}</small>)}{test.requests.slice(0, 8).map((request, index) => <small key={`${request.method}-${request.path}-${index}`}>{request.method} {request.path}</small>)}</li>)}</ul> : <p className="muted-copy">No Jest test files were identified.</p>}</section></div>
        {analysis.warnings.length > 0 && <div className="warning-panel"><b>Coverage notes</b><ul>{analysis.warnings.slice(0, 20).map((warning) => <li key={warning}>{warning}</li>)}</ul></div>}<div className="commit-footnote">Exact analyzed commit <code>{analysis.commitSha}</code><span>· {analysis.commitRef}</span></div>
      </div>}
    </>}
  </section>;
}

function RepositoryManager() {
  const [installations, setInstallations] = useState([]);
  const [repositories, setRepositories] = useState([]);
  const [available, setAvailable] = useState({});
  const [expanded, setExpanded] = useState({});
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyInstallation, setBusyInstallation] = useState('');
  const [busyRepository, setBusyRepository] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const refresh = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [installationResult, repositoryResult] = await Promise.all([api.installations(), api.repositories()]);
      setInstallations(installationResult.installations); setRepositories(repositoryResult.repositories);
      setSelectedId((current) => repositoryResult.repositories.some((repo) => repo.id === current) ? current : repositoryResult.repositories[0]?.id || '');
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  function installApp() { window.location.assign(`${API_BASE_URL}/api/v1/github/app/install`); }
  async function browse(installationId) {
    if (expanded[installationId]) { setExpanded((value) => ({ ...value, [installationId]: false })); return; }
    setExpanded((value) => ({ ...value, [installationId]: true }));
    if (available[installatio…10366 tokens truncated…, { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob); const link = document.createElement('a');
    const slug = report.repository.fullName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    link.href = url; link.download = `api-sentinel-${slug}-${report.impact.head.commitSha.slice(0, 8)}.md`; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const toneForRun = (status) => status === 'completed' ? 'success' : ['failed', 'dispatch_failed'].includes(status) ? 'danger' : ['queued', 'in_progress', 'dispatching'].includes(status) ? 'warning' : 'neutral';
  return <div className="page-stack">
    <section className="panel"><div className="section-heading"><div><h2>Generate evidence report</h2><p>Combines a live impact comparison with saved test and behavior evidence. Reports are generated on demand and downloaded as Markdown.</p></div></div>
      {error && <div className="inline-alert" role="alert">{error}</div>}
      {loading ? <div className="loading-row"><span className="spinner" />Loading repositories…</div> : repositories.length ? <div className="impact-form">
        <label><span>Repository</span><select value={repositoryId} onChange={(e) => setRepositoryId(e.target.value)}>{repositories.map((item) => <option key={item.id} value={item.id}>{item.fullName}</option>)}</select></label>
        {loadingAnalyses ? <div className="loading-row"><span className="spinner" />Loading saved analyses…</div> : analyses.length < 2 ? <div className="empty-inline">Save analyses for two different commits before generating a report.</div> : <>
          <label><span>Base commit</span><select value={baseId} onChange={(e) => { setBaseId(e.target.value); setReport(null); }}>{analyses.map((item) => <option key={item.id} value={item.id}>{analysisOptionLabel(item)}</option>)}</select></label>
          <label><span>Head commit</span><select value={headId} onChange={(e) => { setHeadId(e.target.value); setReport(null); }}>{analyses.map((item) => <option key={item.id} value={item.id}>{analysisOptionLabel(item)}</option>)}</select></label>
          <button className="button button-primary" onClick={generateReport} disabled={generating || !baseId || !headId || baseId === headId}>{generating ? 'Building report…' : 'Generate report'} <ArrowRight size={15} /></button>
        </>}
      </div> : <div className="empty-inline">Connect a repository to generate an evidence report.</div>}
    </section>
    {report && <>
      <section className="panel"><div className="section-heading"><div><h2>{report.repository.fullName}</h2><p>Generated {new Date(report.generatedAt).toLocaleString()} · <code>{report.impact.base.commitSha.slice(0, 8)}</code> → <code>{report.impact.head.commitSha.slice(0, 8)}</code></p></div><button className="button button-secondary" onClick={downloadReport}><FileText size={15} />Download Markdown</button></div>
        <div className="impact-summary"><div><span>Changed files</span><strong>{report.impact.summary.changedFiles}</strong></div><div><span>Affected endpoints</span><strong>{report.impact.summary.affectedEndpoints}</strong></div><div><span>Related tests</span><strong>{report.impact.summary.relatedTests}</strong></div><div><span>Mapping confidence</span><StatusPill tone={report.impact.summary.confidence === 'high' ? 'success' : report.impact.summary.confidence === 'medium' ? 'warning' : 'danger'}>{report.impact.summary.confidence}</StatusPill></div></div>
        {report.impact.warnings.map((warning) => <div className="inline-alert" key={warning}><CircleAlert size={15} />{warning}</div>)}
      </section>
      <div className="planned-grid">
        <section className="panel"><div className="section-heading"><div><h2>Execution evidence</h2><p>Only runs pinned to the selected head commit are included.</p></div></div>{report.runs.length ? <div className="impact-result-list">{report.runs.map((run) => <article className="impact-result" key={run.id}><div className="endpoint-main"><StatusPill tone={toneForRun(run.status)}>{run.conclusion || run.status.replaceAll('_', ' ')}</StatusPill><span>{run.testFramework || 'test'} full suite</span></div><p><code>{run.commitSha}</code> · {new Date(run.createdAt).toLocaleString()} {run.workflowUrl && <>· <a href={run.workflowUrl} target="_blank" rel="noreferrer">Open Actions</a></>}</p></article>)}</div> : <div className="empty-inline">No test run is recorded for this commit.</div>}</section>
        <section className="panel"><div className="section-heading"><div><h2>Behavior evidence</h2><p>Explicit response comparisons tied to the selected head commit.</p></div></div>{report.regressions.length ? <div className="impact-result-list">{report.regressions.map((item) => <article className="impact-result" key={item.id}><div className="endpoint-main"><StatusPill tone={item.classification === 'behavior_changed' ? 'warning' : 'success'}>{item.classification.replaceAll('_', ' ')}</StatusPill><span>{item.method} <code>{item.path}</code> · baseline v{item.baselineVersion}</span></div><p>{item.differences.length ? item.differences.join(' ') : 'No status, schema, or body differences.'}</p></article>)}</div> : <div className="empty-inline">No response comparisons are recorded for this commit.</div>}</section>
      </div>
      <section className="panel"><div className="section-heading"><div><h2>Changed files</h2><p>Source paths returned by the exact base/head GitHub comparison.</p></div></div>{report.impact.changedFiles.length ? <div className="table-wrap"><table><thead><tr><th>File</th><th>Change</th><th>Lines</th></tr></thead><tbody>{report.impact.changedFiles.map((file) => <tr key={`${file.status}:${file.path}`}><td><code>{file.previousPath ? `${file.previousPath} → ` : ''}{file.path}</code></td><td>{file.status}</td><td><span className="diff-add">+{file.additions}</span> / <span className="diff-remove">−{file.deletions}</span></td></tr>)}</tbody></table></div> : <div className="empty-inline">No changed files were reported for this comparison.</div>}</section>
      <section className="panel"><div className="section-heading"><div><h2>Affected endpoints and related tests</h2><p>Derived from saved source analyses and GitHub’s commit comparison.</p></div></div>{report.impact.endpoints.length ? <div className="impact-result-list">{report.impact.endpoints.map((endpoint) => <article className="impact-result" key={`${endpoint.method} ${endpoint.path}`}><div className="endpoint-main"><span className={`method-tag method-${endpoint.method.toLowerCase()}`}>{endpoint.method}</span><code>{endpoint.path}</code><StatusPill tone={endpoint.state === 'removed' ? 'danger' : endpoint.state === 'added' ? 'success' : 'warning'}>{endpoint.state}</StatusPill></div><p>{endpoint.confidence} confidence · related tests: {endpoint.tests.join(', ') || 'none mapped'}</p></article>)}</div> : <div className="empty-inline">No affected endpoint was identified in this comparison.</div>}<p className="muted-copy">Behavior changes are observations that need review. Test failures alone are not behavior regressions.</p></section>
    </>}
  </div>;
}

function SettingsPage({ user, onLogout, loggingOut, theme, onSetTheme }) {
  const [data, setData] = useState(null);
  const [draft, setDraft] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyNotification, setBusyNotification] = useState('');

  useEffect(() => {
    let active = true;
    api.workspaceSettings().then((result) => {
      if (active) { setData(result); setDraft(result.settings); }
    }).catch((loadError) => { if (active) setError(loadError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function saveSettings(event) {
    event.preventDefault();
    setSaving(true); setError(''); setNotice('');
    try {
      const { settings } = await api.updateWorkspaceSettings(draft);
      setDraft(settings);
      setData((current) => ({ ...current, settings, usage: { ...current.usage, limit: settings.monthlyTestRunLimit, remaining: Math.max(0, settings.monthlyTestRunLimit - current.usage.testRunRequests) } }));
      setNotice('Settings saved.');
    } catch (saveError) { setError(saveError.message); }
    finally { setSaving(false); }
  }

  async function markRead(notificationId) {
    setBusyNotification(notificationId); setError('');
    try {
      const { notification } = await api.markNotificationRead(notificationId);
      setData((current) => ({ ...current, notifications: current.notifications.map((item) => item.id === notificationId ? notification : item), unreadCount: Math.max(0, current.unreadCount - 1) }));
    } catch (readError) { setError(readError.message); }
    finally { setBusyNotification(''); }
  }

  async function markAllRead() {
    setBusyNotification('all'); setError('');
    try {
      await api.markAllNotificationsRead();
      setData((current) => ({ ...current, notifications: current.notifications.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() })), unreadCount: 0 }));
    } catch (readError) { setError(readError.message); }
    finally { setBusyNotification(''); }
  }

  return <div className="settings-grid">
    <section className="panel"><div className="section-heading"><div><h2>Account</h2><p>Your authenticated GitHub identity.</p></div><Github size={18} className="panel-icon" /></div><dl className="settings-list"><div><dt>GitHub user</dt><dd>@{user.username}</dd></div><div><dt>Display name</dt><dd>{user.displayName || 'Not provided'}</dd></div><div><dt>Repository access</dt><dd>Only repositories authorized for API Sentinel</dd></div></dl><button className="button button-secondary" onClick={onLogout} disabled={loggingOut}><LogOut size={15} />{loggingOut ? 'Signing out…' : 'Log out'}</button></section>
    <section className="panel"><div className="section-heading"><div><h2>Appearance</h2><p>Choose the color theme used throughout the workspace.</p></div><Sun size={18} className="panel-icon" /></div><div className="theme-options"><button className={theme === 'light' ? 'theme-option active' : 'theme-option'} onClick={() => onSetTheme('light')}><Sun size={18} /><span><b>Light</b><small>Bright canvas and white panels</small></span>{theme === 'light' && <Check size={16} />}</button><button className={theme === 'dark' ? 'theme-option active' : 'theme-option'} onClick={() => onSetTheme('dark')}><Moon size={18} /><span><b>Dark</b><small>Dim canvas and dark panels</small></span>{theme === 'dark' && <Check size={16} />}</button></div></section>
    {error && <div className="inline-alert settings-message" role="alert">{error}</div>}
    {notice && <div className="inline-success settings-message" role="status">{notice}</div>}
    {loading || !draft ? <section className="panel"><div className="loading-row"><span className="spinner" />Loading workspace settings…</div></section> : <>
      <section className="panel"><div className="section-heading"><div><h2>Execution policy</h2><p>Control test-run dispatches and the monthly workspace allowance.</p></div><Activity size={18} className="panel-icon" /></div>
        <form className="settings-form" onSubmit={saveSettings}>
          <label className="settings-toggle"><span><b>Allow test runs</b><small>When paused, new runs cannot be dispatched. Existing runs can still be refreshed.</small></span><input type="checkbox" checked={draft.executionEnabled} onChange={(event) => setDraft({ ...draft, executionEnabled: event.target.checked })} /></label>
          <button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save settings'}</button>
        </form>
      </section>
      <section className="panel"><div className="section-heading"><div><h2>Notifications and usage</h2><p>In-app alerts are saved when a run reaches a terminal state and is refreshed.</p></div><Bell size={18} className="panel-icon" /></div>
        <form className="settings-form" onSubmit={saveSettings}>
          <label className="settings-field"><span>Monthly test-run request limit</span><input type="number" min="1" max="1000" step="1" required value={draft.monthlyTestRunLimit} onChange={(event) => setDraft({ ...draft, monthlyTestRunLimit: Number(event.target.value) })} /><small>Counts accepted run requests, including requests that fail to dispatch. Resets on the first day of each UTC month.</small></label>
          <div className="usage-meter"><div><b>{data.usage.testRunRequests} of {data.usage.limit} requests used</b><span>{data.usage.remaining} remaining · resets {new Date(data.usage.resetAt).toLocaleDateString()}</span></div><progress max={Math.max(data.usage.limit, 1)} value={Math.min(data.usage.testRunRequests, data.usage.limit)} /></div>
          <label className="settings-toggle"><span><b>Successful runs</b><small>Notify when the full test suite passes.</small></span><input type="checkbox" checked={draft.notifications.runSucceeded} onChange={(event) => setDraft({ ...draft, notifications: { ...draft.notifications, runSucceeded: event.target.checked } })} /></label>
          <label className="settings-toggle"><span><b>Failed runs</b><small>Notify when a run fails or cannot be dispatched.</small></span><input type="checkbox" checked={draft.notifications.runFailed} onChange={(event) => setDraft({ ...draft, notifications: { ...draft.notifications, runFailed: event.target.checked } })} /></label>
          <button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save settings'}</button>
        </form>
        <div className="notification-heading"><div><h3>Recent notifications {data.unreadCount > 0 && <span className="notification-count">{data.unreadCount} unread</span>}</h3><p>Showing the latest {data.notifications.length} notifications.</p></div>{data.unreadCount > 0 && <button className="button button-secondary" onClick={markAllRead} disabled={busyNotification !== ''}>{busyNotification === 'all' ? 'Updating…' : 'Mark all read'}</button>}</div>
        {data.notifications.length ? <div className="notification-list">{data.notifications.map((item) => <article className={`notification-item ${item.readAt ? '' : 'unread'}`} key={item.id}><div><b>{item.title}</b><p>{item.repositoryName} · {item.message}</p><time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time>{item.workflowUrl && <a href={item.workflowUrl} target="_blank" rel="noreferrer">Open GitHub Actions</a>}</div>{!item.readAt && <button className="button button-secondary" onClick={() => markRead(item.id)} disabled={busyNotification !== ''}>{busyNotification === item.id ? 'Updating…' : 'Mark read'}</button>}</article>)}</div> : <div className="empty-inline">No run notifications yet. They will appear here after an enabled notification preference matches a refreshed run.</div>}
      </section>
    </>}
  </div>;
}

function Dashboard({ user, onLogout, notice, theme, onToggleTheme, onSetTheme }) {
  const [page, setPage] = useState('overview');
  const [logoutError, setLogoutError] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);
  const changePage = (nextPage) => { setPage(nextPage); setLogoutError(''); };
  async function logout() {
    setLoggingOut(true); setLogoutError('');
    try { await api.logout(); await onLogout(); }
    catch (error) { setLogoutError(error.message); setLoggingOut(false); }
  }
  let action = null;
  if (page === 'repositories') action = <button className="button button-primary" onClick={() => window.location.assign(`${API_BASE_URL}/api/v1/github/app/install`)}><Github size={16} />Connect repository</button>;
  return <div className="app-shell" data-theme={theme}><aside className="sidebar"><Brand /><div className="sidebar-section-label">WORKSPACE</div><nav className="side-navigation" aria-label="Main navigation">{pages.map(({ id, label, icon: Icon }) => <button key={id} className={`side-nav ${page === id ? 'active' : ''}`} onClick={() => changePage(id)} aria-current={page === id ? 'page' : undefined}><Icon size={19} strokeWidth={1.9} /><span>{label}</span></button>)}</nav><div className="sidebar-bottom"><a className="side-nav support-link" href="https://github.com" target="_blank" rel="noreferrer"><CircleHelp size={18} /><span>GitHub support</span><ArrowUpRight size={13} /></a><div className="sidebar-profile"><span className="avatar-initial">{user.username.slice(0, 1).toUpperCase()}</span><span className="sidebar-profile-copy"><b>{user.displayName || user.username}</b><small>@{user.username} · GitHub</small></span><button className="profile-logout" onClick={logout} disabled={loggingOut} aria-label="Log out" title="Log out"><LogOut size={16} /></button></div>{logoutError && <p className="sidebar-error" role="alert">{logoutError}</p>}</div></aside><main className="main-area"><div className="content-shell"><PageHeader page={page} theme={theme} onToggleTheme={onToggleTheme} action={action} onOpenSettings={() => changePage('settings')} />{notice === 'connected' && <div className="inline-success notice-banner"><Check size={16} /> GitHub App installation connected. Choose repositories to add them to this workspace.</div>}{notice === 'error' && <div className="inline-alert notice-banner">The GitHub App installation could not be linked. Start the installation again from Repositories.</div>}{page === 'overview' ? <Overview onOpenRepositories={() => changePage('repositories')} /> : page === 'repositories' ? <RepositoryManager /> : page === 'impact' ? <ImpactPage /> : page === 'settings' ? <SettingsPage user={user} onLogout={logout} loggingOut={loggingOut} theme={theme} onSetTheme={onSetTheme} /> : <PlannedPage page={page} />}<footer className="workspace-footer"><span>API Sentinel <i>·</i> Workspace</span><span>Source-grounded results only</span></footer></div></main></div>;}

export default function App() {
  const [state, setState] = useState({ status: 'loading', user: null, error: '' });
  const [githubNotice, setGithubNotice] = useState('');
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem('api-sentinel-theme') === 'dark' ? 'dark' : 'light'; } catch { return 'light'; } });
  useEffect(() => { try { localStorage.setItem('api-sentinel-theme', theme); } catch { /* theme remains available for this session */ } document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const oauthError = params.get('error'); const githubResult = params.get('github');
    if (oauthError || githubResult) window.history.replaceState({}, '', window.location.pathname);
    setGithubNotice(githubResult || '');
    api.currentUser().then(({ user }) => setState({ status: 'ready', user, error: '' })).catch((error) => {
      const loginError = oauthError ? 'GitHub sign-in was not completed. Please try again.' : (error.message === 'Sign in to continue.' ? '' : error.message);
      setState({ status: 'ready', user: null, error: loginError });
    });
  }, []);
  if (state.status === 'loading') return <div className="loading-screen" data-theme={theme}><div className="loading-mark"><ShieldCheck size={21} /></div><span>Preparing your workspace…</span></div>;
  if (state.user) return <Dashboard user={state.user} onLogout={() => setState({ status: 'ready', user: null, error: '' })} notice={githubNotice} theme={theme} onSetTheme={setTheme} onToggleTheme={() => setTheme((value) => value === 'light' ? 'dark' : 'light')} />;
  return <SignIn error={state.error} theme={theme} onToggleTheme={() => setTheme((value) => value === 'light' ? 'dark' : 'light')} />;
}

