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
        {analysis.endpoints.length ? <div className="endpoint-list">{analysis.endpoints.map((endpoint) => <article className="endpoint-row" key={endpoint.id}><div className="endpoint-main"><span className={`method-tag method-${endpoint.method.toLowerCase()}`}>{endpoint.method}</span><code>{endpoint.path}</code><StatusPill tone={endpoint.confidence === 'high' ? 'success' : endpoint.confidence === 'medium' ? 'warning' : 'danger'}>{endpoint.confidence} confidence</StatusPill></div><p>{endpoint.routeFile}:{endpoint.line ?? 'line unavailable'}{controllerSourceReferences(endpoint).length ? ` · ${controllerSourceReferences(endpoint).join(', ')}` : ''}</p>{endpoint.middlewareNames.length > 0 && <p>Middleware: {endpoint.middlewareNames.join(', ')}</p>}{endpoint.tests.length > 0 && <p>Matched tests: {endpoint.tests.map((test) => test.file).join(', ')}</p>}{endpoint.unsupportedReasons.map((reason) => <p className="warning-copy" key={reason}>{reason}</p>)}</article>)}</div> : <div className="empty-inline">No statically identifiable Express routes were found.</div>}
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
    if (available[installationId]) return;
    setBusyInstallation(installationId); setError('');
    try { const result = await api.availableRepositories(installationId); setAvailable((value) => ({ ...value, [installationId]: result.repositories })); }
    catch (err) { setError(err.message); }
    finally { setBusyInstallation(''); }
  }
  async function connect(installationId, repository) {
    setBusyRepository(repository.githubId); setError(''); setMessage('');
    try { await api.connectRepository({ installationId, repositoryId: repository.githubId, branch: repository.defaultBranch }); setMessage(`${repository.fullName} connected on ${repository.defaultBranch}.`); await refresh(); }
    catch (err) { setError(err.message); }
    finally { setBusyRepository(''); }
  }
  async function disconnect(repository) {
    if (!window.confirm(`Disconnect ${repository.fullName}? It will stop receiving push updates.`)) return;
    setError(''); setMessage('');
    try { await api.disconnectRepository(repository.id); setMessage(`${repository.fullName} disconnected.`); await refresh(); }
    catch (err) { setError(err.message); }
  }
  async function setBranch(repository, branch) {
    try { await api.setBranch(repository.id, branch); setRepositories((items) => items.map((item) => item.id === repository.id ? { ...item, selectedBranch: branch } : item)); }
    catch (err) { setError(err.message); }
  }
  const selectedRepository = repositories.find((repository) => repository.id === selectedId);
  return <div className="page-stack">
    {error && <div className="inline-alert" role="alert"><span>{error}</span><button onClick={() => setError('')}>Dismiss</button></div>}{message && <div className="inline-success" role="status"><Check size={16} />{message}<button onClick={() => setMessage('')}>Dismiss</button></div>}
    <section className="panel app-connection"><div className="section-heading"><div><h2>GitHub App connection</h2><p>Repository access remains scoped to the GitHub installation you authorize.</p></div><button className="button button-primary" onClick={installApp}><Github size={16} />Connect repository</button></div>
      {loading ? <div className="loading-row"><span className="spinner" />Loading GitHub connections…</div> : installations.length === 0 ? <div className="empty-inline"><Github size={18} /><span>No GitHub App installation is linked yet.</span><button className="button button-secondary" onClick={installApp}>Install GitHub App <ArrowUpRight size={14} /></button></div> : <div className="installation-list">{installations.map((installation) => <article className="installation-row" key={installation.id}><div className="installation-avatar">{installation.accountLogin.slice(0, 1).toUpperCase()}</div><div className="installation-copy"><b>{installation.accountLogin}</b><span>{installation.accountType || 'GitHub account'} · {installation.repositorySelection === 'all' ? 'All repositories authorized' : 'Selected repositories authorized'}</span></div><StatusPill tone="success">Active</StatusPill><button className="button button-secondary button-small" onClick={() => browse(installation.id)} disabled={busyInstallation === installation.id}>{busyInstallation === installation.id ? 'Loading…' : expanded[installation.id] ? 'Hide repositories' : 'Browse repositories'}</button>
        {expanded[installation.id] && <div className="available-repos">{available[installation.id] ? available[installation.id].length ? available[installation.id].map((repository) => { const connected = repositories.some((item) => item.githubId === repository.githubId); return <div className="available-repo-row" key={repository.githubId}><div><b>{repository.fullName}</b><span>{repository.isPrivate ? 'Private' : 'Public'} · default {repository.defaultBranch}</span></div>{connected ? <StatusPill tone="success">Connected</StatusPill> : <button className="button button-secondary button-small" onClick={() => connect(installation.id, repository)} disabled={busyRepository === repository.githubId}>{busyRepository === repository.githubId ? 'Connecting…' : 'Connect'}</button>}</div>; }) : <p className="muted-copy">No repositories are available for this installation.</p> : <p className="muted-copy">Loading authorized repositories…</p>}</div>}
      </article>)}</div>}
    </section>
    <section className="panel"><div className="section-heading"><div><h2>Connected repositories <span className="count-pill">{repositories.length}</span></h2><p>Choose a repository to set its branch and view source analysis.</p></div><button className="icon-button" onClick={refresh} disabled={loading} aria-label="Refresh repositories"><RefreshCw size={15} /></button></div>
      {loading ? <div className="loading-row"><span className="spinner" />Loading connected repositories…</div> : repositories.length === 0 ? <div className="empty-panel"><Github size={22} /><b>No repositories connected</b><p>Browse the repositories authorized for your GitHub App installation to connect one.</p></div> : <div className="table-wrap"><table><thead><tr><th>Repository</th><th>Branch</th><th>Visibility</th><th>Status</th><th>Latest push</th><th /></tr></thead><tbody>{repositories.map((repository) => <tr key={repository.id} className={repository.id === selectedId ? 'selected-row' : ''}><td><button className="repo-select" onClick={() => setSelectedId(repository.id)}><Github size={16} /><b>{repository.fullName}</b></button></td><td><code>{repository.selectedBranch}</code></td><td>{repository.isPrivate ? 'Private' : 'Public'}</td><td><StatusPill tone="success">Connected</StatusPill></td><td>{repository.lastPushAt ? new Date(repository.lastPushAt).toLocaleString() : 'No push yet'}</td><td><button className="text-button danger-text" onClick={() => disconnect(repository)}>Disconnect</button></td></tr>)}</tbody></table></div>}
    </section>
    {selectedRepository && <RepositoryDetail key={selectedRepository.id} repository={selectedRepository} onSetBranch={setBranch} />}
  </div>;
}

function RepositoryDetail({ repository, onSetBranch }) {
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => { let active = true; api.branches(repository.id).then(({ branches: items }) => { if (active) setBranches(items); }).catch((err) => { if (active) setError(err.message); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [repository.id]);
  return <section className="panel repository-settings"><div className="section-heading"><div><h2>{repository.fullName}</h2><p>Repository settings and the saved source analysis.</p></div><StatusPill tone="success">Connected</StatusPill></div><div className="repo-controls"><label><span><GitBranch size={15} /> Monitored branch</span><select value={repository.selectedBranch} onChange={(event) => onSetBranch(repository, event.target.value)} disabled={loading || branches.length === 0}>{loading ? <option>Loading branches…</option> : branches.map((branch) => <option key={branch.name} value={branch.name}>{branch.name}{branch.protected ? ' · protected' : ''}</option>)}</select></label><div><span>Default branch</span><code>{repository.defaultBranch}</code></div><div><span>Latest pushed commit</span><code>{repository.lastCommitSha ? repository.lastCommitSha.slice(0, 8) : 'None received'}</code></div></div>{error && <div className="inline-alert" role="alert">{error}</div>}<AnalysisPanel repository={repository} /></section>;
}

function Overview({ onOpenRepositories }) {
  const [repositories, setRepositories] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => { let active = true; api.repositories().then(({ repositories: items }) => { if (active) { setRepositories(items); setSelectedId(items[0]?.id || ''); } }).catch((err) => { if (active) setError(err.message); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, []);
  useEffect(() => { if (!selectedId) { setAnalysis(null); return undefined; } let active = true; api.latestAnalysis(selectedId).then(({ analysis: result }) => { if (active) setAnalysis(result); }).catch(() => { if (active) setAnalysis(null); }); return () => { active = false; }; }, [selectedId]);
  const selected = repositories.find((item) => item.id === selectedId);
  return <div className="page-stack">
    {error && <div className="inline-alert" role="alert">{error}</div>}
    <section className="panel overview-summary"><div className="overview-summary-copy"><span className="panel-kicker"><Activity size={14} /> WORKSPACE STATUS</span><h2>{selected ? selected.fullName : 'Connect a repository to begin'}</h2><p>{selected ? `Monitoring ${selected.selectedBranch} · ${selected.isPrivate ? 'Private' : 'Public'} repository` : 'Connect a GitHub repository to inspect its API surface.'}</p></div><div className="overview-summary-actions">{repositories.length > 0 && <label className="repo-picker"><span>Repository</span><select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>{repositories.map((repository) => <option value={repository.id} key={repository.id}>{repository.fullName}</option>)}</select></label>}<button className="button button-primary" onClick={onOpenRepositories}>{repositories.length ? 'Manage repositories' : 'Connect repository'}<ArrowRight size={15} /></button></div></section>
    {loading ? <div className="loading-row"><span className="spinner" />Loading workspace…</div> : <>
      <div className="metric-grid"><MetricCard label="Connected repositories" value={repositories.length} note="Authorized GitHub repositories" icon={Github} /><MetricCard label="Discovered endpoints" value={analysis?.summary.endpoints ?? '—'} note={analysis ? `Latest analysis · ${analysis.commitSha.slice(0, 8)}` : 'Run a repository analysis first'} icon={GitBranch} /><MetricCard label="Discovered test files" value={analysis?.summary.testFiles ?? '—'} note={analysis?.project.testFramework ? `${analysis.project.testFramework} detected` : 'No supported test runner detected'} icon={Workflow} /><MetricCard label="Analysis status" value={analysis ? analysis.status : 'Not run'} note={analysis ? `Commit ${analysis.commitSha.slice(0, 8)} · ${analysis.commitRef}` : 'No saved analysis for this repository'} icon={ShieldCheck} tone={analysis?.status === 'partial' ? 'metric-warning' : ''} /></div>
      {repositories.length === 0 ? <div className="empty-panel large-empty"><div className="empty-symbol"><ShieldCheck size={28} /></div><h2>Your workspace is ready</h2><p>Connect a repository and run a source analysis to discover its Express endpoints, dependencies and tests.</p><button className="button button-primary" onClick={onOpenRepositories}>Connect repository <ArrowRight size={15} /></button></div> : <div className="overview-grid"><section className="panel"><div className="section-heading"><div><h2>Repository activity</h2><p>Latest push recorded by the GitHub App</p></div><button className="link-button" onClick={onOpenRepositories}>View repositories <ArrowUpRight size={14} /></button></div><div className="activity-details"><span className="activity-dot" /><div><b>{selected?.lastCommitSha ? `Commit ${selected.lastCommitSha.slice(0, 8)} pushed to ${selected.selectedBranch}` : 'Waiting for a push on the selected branch'}</b><span>{selected?.lastPushAt ? new Date(selected.lastPushAt).toLocaleString() : 'No push event has been received for this branch yet.'}</span></div></div>{analysis && <div className="activity-details analysis-activity"><span className="activity-dot violet" /><div><b>{analysis.summary.endpoints} endpoint{analysis.summary.endpoints === 1 ? '' : 's'} discovered</b><span>Source inspection completed for commit {analysis.commitSha.slice(0, 8)}.</span></div><StatusPill tone={analysis.status === 'completed' ? 'success' : 'warning'}>{analysis.status}</StatusPill></div>}</section><section className="panel next-step-panel"><span className="panel-kicker"><Sparkles size={14} /> NEXT STEP</span><h2>{analysis ? 'Review your source map' : 'Analyze your repository'}</h2><p>{analysis ? 'Inspect the discovered endpoints, relationships and test mappings on the repository page.' : 'Run a source analysis to identify Express routes and discover test files in the selected repository.'}</p><button className="button button-secondary" onClick={onOpenRepositories}>{analysis ? 'Open analysis' : 'Open repositories'} <ArrowRight size={14} /></button></section></div>}
      <footer className="page-footnote"><span>API Sentinel</span><span>Repository discovery and manual behavior comparisons use saved repository evidence.</span></footer>
    </>}
  </div>;
}

function ImpactPage() {
  const [repositories, setRepositories] = useState([]);
  const [repositoryId, setRepositoryId] = useState('');
  const [analyses, setAnalyses] = useState([]);
  const [baseId, setBaseId] = useState('');
  const [headId, setHeadId] = useState('');
  const [impact, setImpact] = useState(null);
  const [loading, setLoading] = useState(true);
  const [comparing, setComparing] = useState(false);
  const [startingRun, setStartingRun] = useState(false);
  const [runNotice, setRunNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api.repositories().then(({ repositories: items }) => {
      if (!active) return;
      setRepositories(items);
      setRepositoryId(items[0]?.id || '');
    }).catch((err) => { if (active) setError(err.message); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    setAnalyses([]); setImpact(null); setBaseId(''); setHeadId('');
    if (!repositoryId) return undefined;
    api.analyses(repositoryId).then(({ analyses: items }) => {
      if (!active) return;
      setAnalyses(items);
      setHeadId(items[0]?.id || '');
      setBaseId(items[1]?.id || '');
    }).catch((err) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [repositoryId]);

  async function compare() {
    setComparing(true); setError(''); setImpact(null);
    try { const result = await api.compareImpact(repositoryId, baseId, headId); setImpact(result.impact); }
    catch (err) { setError(err.message); }
    finally { setComparing(false); }
  }
  async function startRun() {
    setStartingRun(true); setError(''); setRunNotice('');
    try { const { run } = await api.startRun(repositoryId, baseId, headId); setRunNotice(`Full-suite run queued for ${run.commitSha.slice(0, 8)}. Open Test Runs to follow its status.`); }
    catch (err) { setError(err.message); }
    finally { setStartingRun(false); }
  }
  const base = analyses.find((item) => item.id === baseId);
  const head = analyses.find((item) => item.id === headId);
  return <div className="page-stack impact-page">
    {error && <div className="inline-alert" role="alert">{error}</div>}
    {runNotice && <div className="inline-success">{runNotice}</div>}
    <section className="panel impact-controls"><div className="section-heading"><div><h2>Compare analyzed commits</h2><p>Impact uses persisted source maps and GitHub’s exact commit comparison.</p></div><StatusPill tone="success">Active</StatusPill></div>
      {loading ? <div className="loading-row"><span className="spinner" />Loading connected repositories…</div> : repositories.length === 0 ? <div className="empty-inline"><Github size={18} /><span>Connect a repository and analyze at least two commits to map change impact.</span></div> : <div className="impact-form">
        <label><span>Repository</span><select value={repositoryId} onChange={(event) => setRepositoryId(event.target.value)}>{repositories.map((repo) => <option key={repo.id} value={repo.id}>{repo.fullName}</option>)}</select></label>
        <label><span>Base commit</span><select value={baseId} onChange={(event) => setBaseId(event.target.value)} disabled={analyses.length < 2}>{analyses.map((item) => <option key={item.id} value={item.id}>{analysisOptionLabel(item)}</option>)}</select></label>
        <label><span>Head commit</span><select value={headId} onChange={(event) => setHeadId(event.target.value)} disabled={!analyses.length}>{analyses.map((item) => <option key={item.id} value={item.id}>{analysisOptionLabel(item)}</option>)}</select></label>
        <button className="button button-primary" onClick={compare} disabled={comparing || analyses.length < 2 || !baseId || !headId || baseId === headId}>{comparing ? 'Mapping impact…' : 'Compare commits'} <ArrowRight size={15} /></button>
      </div>}
      {!loading && repositories.length > 0 && analyses.length < 2 && <div className="empty-inline impact-hint"><CircleHelp size={17} /><span>Two different commits need saved analyses. Analyze the current branch, then analyze again after a new commit is pushed or select another branch with a different commit.</span></div>}
      {base && head && <p className="muted-copy impact-range">Comparing <code>{base.commitSha}</code> to <code>{head.commitSha}</code>.</p>}
    </section>
    {impact && <>
      <section className="panel impact-summary"><div><span>Changed files</span><strong>{impact.summary.changedFiles}</strong></div><div><span>Affected endpoints</span><strong>{impact.summary.affectedEndpoints}</strong></div><div><span>Related tests</span><strong>{impact.summary.relatedTests}</strong></div><div><span>Mapping confidence</span><StatusPill tone={impact.summary.confidence === 'high' ? 'success' : impact.summary.confidence === 'medium' ? 'warning' : 'danger'}>{impact.summary.confidence}</StatusPill></div></section>
      <section className="panel"><div className="section-heading"><div><h2>Run this commit</h2><p>Run the complete {head?.project?.testFramework || 'Jest or Vitest'} suite at the exact head commit on a temporary GitHub-hosted runner.</p></div><button className="button button-primary" onClick={startRun} disabled={startingRun || !head?.project?.testFramework || head?.project?.packageManager !== 'npm'}>{startingRun ? 'Queueing run…' : `Run full ${head?.project?.testFramework || 'test'} suite`} <ArrowRight size={15} /></button></div>{head && !head.project?.testFramework && <p className="muted-copy">Jest or Vitest was not detected in this saved analysis. Add one as a dependency, set the package.json test script if both are installed, then analyze this commit again.</p>}{head?.project?.testFramework && head.project.packageManager !== 'npm' && <p className="muted-copy">This workflow currently requires an npm lockfile. Add package-lock.json and analyze this commit again.</p>}</section>
      {impact.warnings.map((warning) => <div className="inline-alert" key={warning}><CircleAlert size={16} />{warning}</div>)}
      <section className="panel"><div className="section-heading"><div><h2>Changed files</h2><p>GitHub reports {impact.aheadBy} commits ahead of the merge base.</p></div></div>{impact.changedFiles.length ? <div className="table-wrap"><table><thead><tr><th>File</th><th>Change</th><th>Lines</th></tr></thead><tbody>{impact.changedFiles.map((file) => <tr key={`${file.status}:${file.path}`}><td><code>{file.previousPath ? `${file.previousPath} → ` : ''}{file.path}</code></td><td><StatusPill tone={file.status === 'removed' ? 'danger' : file.status === 'added' ? 'success' : 'warning'}>{file.status}</StatusPill></td><td><span className="diff-add">+{file.additions}</span> / <span className="diff-remove">−{file.deletions}</span></td></tr>)}</tbody></table></div> : <div className="empty-inline">No changed files in this commit range.</div>}</section>
      <div className="planned-grid"><section className="panel"><div className="section-heading"><div><h2>Affected endpoints</h2><p>Reached through changed route, controller or dependency files.</p></div></div>{impact.endpoints.length ? <div className="impact-result-list">{impact.endpoints.map((endpoint) => <article className="impact-result" key={`${endpoint.method} ${endpoint.path}`}><div className="endpoint-main"><span className={`method-tag method-${endpoint.method.toLowerCase()}`}>{endpoint.method}</span><code>{endpoint.path}</code><StatusPill tone={endpoint.state === 'removed' ? 'danger' : endpoint.state === 'added' ? 'success' : 'warning'}>{endpoint.state}</StatusPill></div><p>Evidence: {endpoint.files.length ? endpoint.files.join(', ') : 'changed mapped test'} · {endpoint.confidence} confidence</p><p>Related tests: {endpoint.tests.length ? endpoint.tests.join(', ') : 'No static mapping found'}</p></article>)}</div> : <div className="empty-inline"><GitBranch size={17} /><span>No discovered endpoint was reached from the changed files and dependency graph.</span></div>}</section>
        <section className="panel"><div className="section-heading"><div><h2>Related tests</h2><p>Candidate tests linked to changed files or affected endpoints. Tests are not run during impact analysis.</p></div></div>{impact.tests.length ? <div className="impact-result-list">{impact.tests.map((test) => <article className="impact-result test-impact" key={test.path}><code>{test.path}</code><p>{test.reason}</p><StatusPill tone={test.confidence === 'high' ? 'success' : test.confidence === 'medium' ? 'warning' : 'danger'}>{test.confidence} confidence</StatusPill></article>)}</div> : <div className="empty-inline"><CircleHelp size={17} /><span>No tests were identified as directly related. Run the full suite to avoid skipping coverage.</span></div>}{impact.summary.fullSuiteRecommended && <div className="inline-alert full-suite-note"><AlertTriangle size={15} />Full test suite recommended because impact evidence is incomplete or no tests were mapped.</div>}</section></div>
    </>}
  </div>;
}

const upcoming = {
  'test-runs': { title: 'Test execution', text: 'Runs execute on temporary GitHub-hosted runners at the exact analyzed commit. API Sentinel credentials are never sent to repository code.' },
  failures: { title: 'Failure insights', text: 'Related failed workflow steps are grouped using GitHub Actions job metadata. A failed suite is not automatically an API behavior regression.' },
  reports: { title: 'Evidence reports', text: 'Generate a report from saved commit analyses, an impact comparison, test runs, and recorded behavior comparisons.' },
  baselines: { title: 'Approved response baselines', text: 'Create draft snapshots, approve versions, and compare later observed responses at saved analyzed commits.' },
};

function TestRunsPage() {
  const [repositories, setRepositories] = useState([]);
  const [repositoryId, setRepositoryId] = useState('');
  const [runs, setRuns] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  useEffect(() => { api.repositories().then(({ repositories: items }) => { setRepositories(items); setRepositoryId(items[0]?.id || ''); }).catch((e) => setError(e.message)).finally(() => setLoading(false)); }, []);
  const loadRuns = useCallback(async () => { if (!repositoryId) { setRuns([]); return; } try { const { runs: items } = await api.runs(repositoryId); setRuns(items); setError(''); } catch (e) { setError(e.message); } }, [repositoryId]);
  useEffect(() => { loadRuns(); }, [loadRuns]);
  useEffect(() => { if (!runs.some((run) => ['queued', 'in_progress'].includes(run.status))) return undefined; const timer = window.setInterval(async () => { setRefreshing(true); try { await Promise.all(runs.filter((run) => ['queued', 'in_progress'].includes(run.status)).map((run) => api.refreshRun(repositoryId, run.id))); await loadRuns(); } finally { setRefreshing(false); } }, 12000); return () => window.clearInterval(timer); }, [runs, repositoryId, loadRuns]);
  async function refreshAll() { setRefreshing(true); try { await Promise.all(runs.filter((run) => ['queued', 'in_progress'].includes(run.status)).map((run) => api.refreshRun(repositoryId, run.id))); await loadRuns(); } finally { setRefreshing(false); } }
  const tone = (status) => ['completed'].includes(status) ? 'success' : ['failed', 'dispatch_failed'].includes(status) ? 'danger' : ['queued', 'in_progress', 'dispatching'].includes(status) ? 'warning' : 'neutral';
  return <div className="page-stack"><section className="panel"><div className="section-heading"><div><h2>Execution history</h2><p>Full Jest or Vitest suite · exact commit checkout · ephemeral GitHub-hosted runner</p></div><button className="button button-secondary" onClick={refreshAll} disabled={refreshing || loading}><RefreshCw size={15} />{refreshing ? 'Refreshing…' : 'Refresh'}</button></div>{error && <div className="inline-alert" role="alert">{error}</div>}{loading ? <div className="loading-row"><span className="spinner" />Loading repositories…</div> : repositories.length === 0 ? <div className="empty-inline">Connect a GitHub repository to view test runs.</div> : <label className="impact-form"><span>Repository</span><select value={repositoryId} onChange={(e) => setRepositoryId(e.target.value)}>{repositories.map((repo) => <option key={repo.id} value={repo.id}>{repo.fullName}</option>)}</select></label>}{runs.length > 0 && <div className="table-wrap"><table><thead><tr><th>Commit</th><th>Selection</th><th>Created</th><th>Result</th><th>Workflow</th></tr></thead><tbody>{runs.map((run) => <tr key={run.id}><td><code>{run.commitSha.slice(0, 8)}</code><small className="muted-copy"> · {run.commitRef}</small></td><td>Full {run.testFramework || 'Jest'} suite</td><td>{new Date(run.createdAt).toLocaleString()}</td><td><StatusPill tone={tone(run.status)}>{run.conclusion || run.status.replaceAll('_', ' ')}</StatusPill></td><td>{run.workflowUrl ? <a className="link-button" href={run.workflowUrl} target="_blank" rel="noreferrer">Open Actions <ArrowUpRight size={13} /></a> : '—'}</td></tr>)}</tbody></table></div>}{!loading && repositoryId && runs.length === 0 && <div className="empty-inline">No execution runs yet. Compare two analyzed commits and start a full-suite run from Impact Analysis.</div>}</section></div>;
}

function BaselinesPage() {
  const [repositories, setRepositories] = useState([]);
  const [repositoryId, setRepositoryId] = useState('');
  const [data, setData] = useState({ baselines: [], regressions: [], endpoints: [], analysisCommitSha: '' });
  const [endpointId, setEndpointId] = useState('');
  const [baselineId, setBaselineId] = useState('');
  const [commitSha, setCommitSha] = useState('');
  const [statusCode, setStatusCode] = useState('200');
  const [bodyText, setBodyText] = useState('{}');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => { api.repositories().then(({ repositories: items }) => { setRepositories(items); setRepositoryId(items[0]?.id || ''); }).catch((e) => setError(e.message)).finally(() => setLoading(false)); }, []);
  const load = useCallback(async () => {
    if (!repositoryId) { setData({ baselines: [], regressions: [], endpoints: [], analysisCommitSha: '' }); return; }
    try {
      const result = await api.baselines(repositoryId); setData(result);
      setEndpointId((current) => result.endpoints.some((item) => item.id === current) ? current : result.endpoints[0]?.id || '');
      setBaselineId((current) => result.baselines.some((item) => item.id === current) ? current : result.baselines[0]?.id || '');
      if (result.analysisCommitSha) setCommitSha((current) => current || result.analysisCommitSha);
      setError('');
    } catch (e) { setError(e.message); }
  }, [repositoryId]);
  useEffect(() => { load(); }, [load]);
  const selectedBaseline = data.baselines.find((item) => item.id === baselineId);
  async function submit(operation) {
    setSaving(true); setError(''); setMessage('');
    try {
      let body;
      try { body = JSON.parse(bodyText); } catch { throw new Error('Response body must be valid JSON.'); }
      const input = { commitSha: commitSha.trim(), statusCode: Number(statusCode), body };
      let result;
      if (operation === 'create') result = await api.createBaseline(repositoryId, { ...input, endpointId });
      if (operation === 'version') result = await api.addBaselineVersion(repositoryId, baselineId, input);
      if (operation === 'approve') result = await api.approveBaseline(repositoryId, baselineId);
      if (operation === 'compare') result = await api.compareBaseline(repositoryId, baselineId, input);
      if (operation === 'create') setBaselineId(result.baseline.id);
      setMessage(operation === 'compare' ? `Comparison recorded: ${result.regression.classification.replaceAll('_', ' ')}.` : operation === 'approve' ? `Baseline version ${result.baseline.activeVersion} approved.` : operation === 'version' ? `Draft version ${result.baseline.versions.at(-1).version} added. Approve it to make it active.` : 'Draft baseline created. Review and approve it to activate comparisons.');
      await load();
    } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  }
  const tone = (classification) => classification === 'behavior_changed' ? 'danger' : 'success';
  return <div className="page-stack">
    {error && <div className="inline-alert" role="alert">{error}</div>}{message && <div className="inline-success" role="status"><Check size={15} />{message}</div>}
    <section className="panel"><div className="section-heading"><div><h2>Observed response baselines</h2><p>Save a real endpoint response, approve it, then compare later observations at analyzed commits.</p></div><StatusPill tone="warning">Manual observations</StatusPill></div>
      {loading ? <div className="loading-row"><span className="spinner" />Loading repositories…</div> : repositories.length === 0 ? <div className="empty-inline">Connect a repository and analyze it before creating response baselines.</div> : <div className="baseline-form">
        <label><span>Repository</span><select value={repositoryId} onChange={(e) => { setRepositoryId(e.target.value); setBaselineId(''); setCommitSha(''); }}>{repositories.map((repo) => <option key={repo.id} value={repo.id}>{repo.fullName}</option>)}</select></label>
        <label><span>Endpoint</span><select value={endpointId} onChange={(e) => setEndpointId(e.target.value)} disabled={!data.endpoints.length}><option value="">Select endpoint</option>{data.endpoints.map((endpoint) => <option key={endpoint.id} value={endpoint.id}>{endpoint.method} {endpoint.path} · {endpoint.confidence}</option>)}</select></label>
        {data.baselines.length > 0 && <label><span>Baseline</span><select value={baselineId} onChange={(e) => setBaselineId(e.target.value)}><option value="">Create a new baseline</option>{data.baselines.map((item) => <option key={item.id} value={item.id}>{item.method} {item.path} · {item.status}</option>)}</select></label>}
        <label><span>Observed commit SHA</span><input value={commitSha} onChange={(e) => setCommitSha(e.target.value)} placeholder={data.analysisCommitSha || '40 character commit SHA'} /></label>
        <label><span>HTTP status</span><input type="number" min="100" max="599" value={statusCode} onChange={(e) => setStatusCode(e.target.value)} /></label>
        <label className="baseline-body"><span>Observed JSON response body</span><textarea value={bodyText} onChange={(e) => setBodyText(e.target.value)} rows="6" spellCheck="false" /></label>
        <div className="baseline-actions">
          {!selectedBaseline && <button className="button button-primary" onClick={() => submit('create')} disabled={saving || !endpointId || !commitSha}>{saving ? 'Saving…' : 'Save draft baseline'}</button>}
          {selectedBaseline?.status === 'draft' && <><button className="button button-secondary" onClick={() => submit('version')} disabled={saving || !commitSha}>{saving ? 'Saving…' : 'Add another draft version'}</button><button className="button button-primary" onClick={() => submit('approve')} disabled={saving}>{saving ? 'Approving…' : `Approve version ${selectedBaseline.versions.at(-1)?.version || ''}`}</button>{selectedBaseline.activeVersion && <button className="button button-secondary" onClick={() => submit('compare')} disabled={saving || !commitSha}>{saving ? 'Comparing…' : `Compare with active v${selectedBaseline.activeVersion}`}</button>}</>}
          {selectedBaseline?.status === 'approved' && <><button className="button button-secondary" onClick={() => submit('version')} disabled={saving || !commitSha}>{saving ? 'Saving…' : 'Add draft version'}</button><button className="button button-primary" onClick={() => submit('compare')} disabled={saving || !commitSha}>{saving ? 'Comparing…' : 'Compare observation'}</button></>}
        </div>
      </div>}
      {data.analysisCommitSha && <p className="muted-copy">Latest saved endpoint analysis: <code>{data.analysisCommitSha}</code>. Snapshots must reference a saved analysis commit. Response data is stored as supplied; omit secrets and personal data.</p>}
    </section>
    <section className="panel"><div className="section-heading"><div><h2>Baseline versions</h2><p>Only the explicitly approved version is used for regression comparisons.</p></div></div>{data.baselines.length ? <div className="impact-result-list">{data.baselines.map((item) => <article className="impact-result" key={item.id}><div className="endpoint-main"><span className={`method-tag method-${item.method.toLowerCase()}`}>{item.method}</span><code>{item.path}</code><StatusPill tone={item.status === 'approved' ? 'success' : 'warning'}>{item.status}{item.activeVersion ? ` · v${item.activeVersion} active` : ''}</StatusPill></div>{item.versions.map((version) => <p key={version.version}>v{version.version} · HTTP {version.statusCode} · <code>{version.commitSha.slice(0, 8)}</code>{version.approvedAt ? ` · approved ${new Date(version.approvedAt).toLocaleString()}` : ' · awaiting approval'}</p>)}</article>)}</div> : <div className="empty-inline">No baselines saved yet. Record an observed response above to create a draft.</div>}</section>
    <section className="panel"><div className="section-heading"><div><h2>Behavior comparisons</h2><p>Reports distinguish response changes from test-run outcomes.</p></div></div>{data.regressions.length ? <div className="table-wrap"><table><thead><tr><th>Commit</th><th>Endpoint</th><th>Baseline</th><th>Result</th><th>Differences</th><th>Compared</th></tr></thead><tbody>{data.regressions.map((item) => <tr key={item.id}><td><code>{item.commitSha.slice(0, 8)}</code></td><td>{item.method} <code>{item.path}</code></td><td>v{item.baselineVersion}</td><td><StatusPill tone={tone(item.classification)}>{item.classification.replaceAll('_', ' ')}</StatusPill></td><td>{item.differences.length ? item.differences.join(' ') : 'No status, schema or body changes.'}</td><td>{new Date(item.createdAt).toLocaleString()}</td></tr>)}</tbody></table></div> : <div className="empty-inline">No response comparisons recorded.</div>}</section>
  </div>;
}

function PlannedPage({ page }) {
  const details = upcoming[page];
  if (page === 'test-runs') return <TestRunsPage />;
  if (page === 'failures') return <FailureInsightsPage />;
  if (page === 'reports') return <ReportsPage />;
  if (page === 'baselines') return <BaselinesPage />;
  return <div className="page-stack"><section className="panel planned-banner"><div className="planned-icon"><Workflow size={22} /></div><div><span className="panel-kicker">PLANNED CAPABILITY</span><h2>{details.title}</h2><p>{details.text}</p><StatusPill tone="neutral">Not active yet</StatusPill></div></section><div className="planned-grid"><section className="panel"><span className="panel-kicker">CURRENT INPUT</span><h3>Repository analysis</h3><p>Connect a repository and inspect a real commit from the Repositories page. That analysis is persisted and can be reviewed now.</p></section><section className="panel"><span className="panel-kicker">AVAILABILITY</span><h3>Available after implementation</h3><p>This page will use saved project data when the capability is implemented and manually accepted. There are no illustrative run records here.</p></section></div></div>;
}

function FailureInsightsPage() {
  const [repositories, setRepositories] = useState([]);
  const [repositoryId, setRepositoryId] = useState('');
  const [data, setData] = useState({ groups: [], analyzedRunCount: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => { api.repositories().then(({ repositories: items }) => { setRepositories(items); setRepositoryId(items[0]?.id || ''); }).catch((e) => setError(e.message)).finally(() => setLoading(false)); }, []);
  useEffect(() => { if (!repositoryId) { setData({ groups: [], analyzedRunCount: 0 }); return; } api.failures(repositoryId).then(setData).catch((e) => setError(e.message)); }, [repositoryId]);
  return <div className="page-stack"><section className="panel"><div className="section-heading"><div><h2>Failure groups</h2><p>Grouped from failed runs using GitHub Actions job and step conclusions.</p></div></div>{error && <div className="inline-alert" role="alert">{error}</div>}{loading ? <div className="loading-row"><span className="spinner" />Loading repositories…</div> : repositories.length ? <label className="impact-form"><span>Repository</span><select value={repositoryId} onChange={(e) => setRepositoryId(e.target.value)}>{repositories.map((repo) => <option key={repo.id} value={repo.id}>{repo.fullName}</option>)}</select></label> : <div className="empty-inline">Connect a GitHub repository to inspect execution failures.</div>}{data.groups.length ? data.groups.map((group) => <article className="impact-result" key={group.id}><div className="endpoint-main"><StatusPill tone="danger">{group.count} run{group.count === 1 ? '' : 's'}</StatusPill><strong>{group.label}</strong></div>{group.runs.map((run) => <p key={run.id}><code>{run.commitSha.slice(0, 8)}</code> · {run.testFramework || 'test'} · {run.failedSteps.length ? `Failed step: ${run.failedSteps.join(', ')}` : 'Step details unavailable'} · {run.workflowUrl && <a href={run.workflowUrl} target="_blank" rel="noreferrer">Open Actions</a>}</p>)}</article>) : !loading && repositoryId && <div className="empty-inline">No failed execution runs in the latest 50 runs.</div>}<p className="muted-copy">Reviewed {data.analyzedRunCount} failed runs. {data.evidence || 'No test output or repository artifacts are stored.'} A test failure alone is not classified as an API behavior regression.</p></section></div>;
}

function ReportsPage() {
  const [repositories, setRepositories] = useState([]);
  const [repositoryId, setRepositoryId] = useState('');
  const [analyses, setAnalyses] = useState([]);
  const [baseId, setBaseId] = useState('');
  const [headId, setHeadId] = useState('');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingAnalyses, setLoadingAnalyses] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { api.repositories().then(({ repositories: items }) => { setRepositories(items); setRepositoryId(items[0]?.id || ''); }).catch((e) => setError(e.message)).finally(() => setLoading(false)); }, []);
  useEffect(() => {
    if (!repositoryId) { setAnalyses([]); setBaseId(''); setHeadId(''); setReport(null); return undefined; }
    let active = true;
    setLoadingAnalyses(true); setError(''); setReport(null);
    api.analyses(repositoryId).then(({ analyses: items }) => {
      if (!active) return;
      setAnalyses(items); setHeadId(items[0]?.id || ''); setBaseId(items[1]?.id || '');
    }).catch((e) => { if (active) setError(e.message); }).finally(() => { if (active) setLoadingAnalyses(false); });
    return () => { active = false; };
  }, [repositoryId]);

  async function generateReport() {
    if (!repositoryId || !baseId || !headId || baseId === headId) return;
    setGenerating(true); setError(''); setReport(null);
    try {
      const [impactResult, runResult, baselineResult] = await Promise.all([api.compareImpact(repositoryId, baseId, headId), api.runs(repositoryId), api.baselines(repositoryId)]);
      const impact = impactResult.impact;
      const reportRuns = runResult.runs.filter((item) => item.commitSha === impact.head.commitSha);
      const regressions = baselineResult.regressions.filter((item) => item.commitSha === impact.head.commitSha);
      setReport({ repository: repositories.find((item) => item.id === repositoryId), impact, runs: reportRuns, regressions, baselines: baselineResult.baselines.filter((item) => item.status === 'approved'), generatedAt: new Date().toISOString() });
    } catch (e) { setError(e.message); }
    finally { setGenerating(false); }
  }

  function downloadReport() {
    if (!report) return;
    const blob = new Blob([createEvidenceReportMarkdown(report)], { type: 'text/markdown;charset=utf-8' });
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
