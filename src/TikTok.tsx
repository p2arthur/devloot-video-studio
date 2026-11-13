import { useEffect, useState } from 'react';
import { BarChart3, Copy, Download, ExternalLink, RefreshCw, Upload } from 'lucide-react';
import type { Project } from '../shared/types';
import type { Experiment, TikTokConnection, TikTokOAuthSetup, TikTokPost, PerformanceReport, PerformanceRow } from '../shared/tiktok';
import { metricRates } from '../shared/tiktok-metrics';

async function api<T>(url: string, body?: unknown): Promise<T> {
  const response = await fetch(url, body === undefined ? undefined : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'TikTok request failed.');
  return data;
}
const media = (file: string) => `/artifacts/${file.split('/').map(encodeURIComponent).join('/')}`;
const percent = (value: number | null | undefined) => value == null ? '—' : `${value.toFixed(2)}%`;
const number = (value: number | undefined) => value === undefined ? '—' : value.toLocaleString();
const localDate = () => { const now = new Date(); return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 16); };
const defaultExperiment: Experiment = { pillar: 'Developer tools', hookType: 'problem', experiment: '', variant: '', hypothesis: '', cta: '' };

export function TikTok({ projects, initialProjectId }: { projects: { id: string; title: string }[]; initialProjectId?: string }) {
  const [tab, setTab] = useState<'upload' | 'performance'>('upload');
  const [connection, setConnection] = useState<TikTokConnection | null>(null);
  const [oauth, setOAuth] = useState<TikTokOAuthSetup | null>(null);
  const [posts, setPosts] = useState<TikTokPost[]>([]);
  const [projectId, setProjectId] = useState(initialProjectId || projects[0]?.id || '');
  const [project, setProject] = useState<Project | null>(null);
  const [exportId, setExportId] = useState('');
  const [caption, setCaption] = useState('');
  const [experiment, setExperiment] = useState<Experiment>(defaultExperiment);
  const [scheduled, setScheduled] = useState(false);
  const [scheduledAt, setScheduledAt] = useState('');
  const [consent, setConsent] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [window, setWindow] = useState<PerformanceReport['window']>('24h');
  const [group, setGroup] = useState('hook');
  const [report, setReport] = useState<PerformanceReport | null>(null);
  const artifact = project?.exports.find(e => e.id === exportId);
  const existing = posts.find(p => p.accountId === connection?.accountId && p.exportId === exportId);
  async function refreshPosts() { setPosts(await api<TikTokPost[]>('/api/tiktok/posts')); }
  async function refreshReport() { setReport(await api<PerformanceReport>(`/api/tiktok/performance?window=${window}&group=${group}`)); }
  async function action(fn: () => Promise<void>) {
    setWorking(true); setError(''); setNotice('');
    try { await fn(); } catch (e) { setError((e as Error).message); } finally { setWorking(false); }
  }
  useEffect(() => {
    let disposed = false, polling = false;
    void Promise.all([api<TikTokConnection>('/api/tiktok/connection'), api<TikTokPost[]>('/api/tiktok/posts'), api<TikTokOAuthSetup>('/api/tiktok/oauth/setup')]).then(([account, history, setup]) => {
      if (!disposed) { setConnection(account); setPosts(history); setOAuth(setup); }
    }).catch(e => { if (!disposed) setError(e.message); });
    const timer = setInterval(async () => {
      if (polling) return;
      polling = true;
      try { const history = await api<TikTokPost[]>('/api/tiktok/posts'); if (!disposed) setPosts(history); }
      catch { if (!disposed) setError('Cannot refresh TikTok status. Check the studio server.'); }
      finally { polling = false; }
    }, 5000);
    return () => { disposed = true; clearInterval(timer); };
  }, []);
  useEffect(() => {
    let disposed = false;
    setProject(null); setExportId(''); setConsent(false);
    if (projectId) void api<Project>(`/api/projects/${projectId}`).then(p => {
      if (disposed) return;
      setProject(p); setExportId(p.exports.find(e => e.target === 'tiktok')?.id || '');
      setCaption((p.creativeBrief?.caption || p.repository.description || p.title).slice(0, 2200));
      const brief = p.creativeBrief;
      setExperiment(brief ? { pillar: 'Sprint 1 / ' + brief.format, hookType: brief.format === 'workflow' ? 'problem' : brief.format === 'result' ? 'demo' : 'other', experiment: brief.sprintId, variant: `${brief.format} / opening-${brief.selectedHook + 1}`, hypothesis: 'Compare attention, usefulness, and follows across formats at matched post ages; posting slots are exploratory.', cta: brief.cta } : defaultExperiment);
    }).catch(e => { if (!disposed) setError(e.message); });
    return () => { disposed = true; };
  }, [projectId]);
  useEffect(() => {
    if (tab !== 'performance') return;
    let disposed = false;
    setReport(null);
    void api<PerformanceReport>(`/api/tiktok/performance?window=${window}&group=${group}`).then(r => { if (!disposed) setReport(r); }).catch(e => { if (!disposed) setError(e.message); });
    return () => { disposed = true; };
  }, [tab, window, group]);
  async function submit() {
    if (!project || !artifact || !connection?.verified || !consent) return;
    if (scheduled && (!scheduledAt || new Date(scheduledAt).getTime() <= Date.now())) throw new Error('Choose a future upload time.');
    await api(`/api/projects/${project.id}/tiktok`, { accountId: connection.accountId, exportId, caption, experiment, consent, ...(scheduled ? { scheduledAt: new Date(scheduledAt).toISOString() } : {}) });
    setNotice('Upload queued. TikTok will notify you to finish publishing. The caption is saved here for copying.');
    setConsent(false); await refreshPosts();
  }
  async function postAction(id: string, operation: string, body: unknown = {}) { await api(`/api/tiktok/posts/${id}/${operation}`, body); await refreshPosts(); }
  function changeExperiment(key: keyof Experiment, value: string) { setExperiment(old => ({ ...old, [key]: value })); }
  async function connect() {
    const result = await api<{ url: string }>('/api/tiktok/oauth/start', {});
    globalThis.window.location.assign(result.url);
  }

  return <section className="page-content tiktok-page">
    <div className="page-heading"><div><span className="eyebrow">PUBLISH. MEASURE. TEST THE NEXT IDEA.</span><h1>TikTok</h1></div><BarChart3 size={28}/></div>
    <div className="tiktok-tabs" role="tablist" aria-label="TikTok workspace"><button role="tab" aria-selected={tab === 'upload'} onClick={() => setTab('upload')}>Uploads</button><button role="tab" aria-selected={tab === 'performance'} onClick={() => setTab('performance')}>Performance & experiments</button></div>
    {error && <p className="alert error" role="alert">{error}</p>}{notice && <p className="alert success" role="status">{notice}</p>}
    {tab === 'upload' ? <>
      <p className="page-intro">Send a finished video to your TikTok inbox. Review and publish it in TikTok, then track what people watch and share.</p>
      <div className="instagram-account"><div><strong>{connection?.displayName || 'TikTok account'}</strong><p>{connection?.message || 'Loading connection…'}</p>{connection?.configured && <small>{connection.autoRefresh ? 'Automatic token renewal configured' : 'Manual token renewal · scheduled uploads need a valid token'}</small>}</div><button className="button outline compact" disabled={working || !oauth?.available} onClick={() => void action(connect)}>{connection?.configured ? 'Reconnect TikTok' : 'Connect TikTok'}</button><button className="button outline compact" disabled={working || !connection?.configured} onClick={() => void action(async () => { setConnection(await api('/api/tiktok/verify', {})); setConsent(false); })}><RefreshCw size={15}/> Verify account</button></div>
      <details className="instagram-setup" open={!connection?.configured}><summary>TikTok connection setup</summary>
        <p>{oauth?.available ? 'App credentials are configured. Choose Connect TikTok, sign in as dev_radar, and authorize profile access, uploads, and video metrics. Then verify the account here before uploading.' : 'One-time app setup is required before Connect TikTok becomes available.'}</p>
        <ol><li>Register a TikTok developer app with Desktop Login Kit, Content Posting API, and Display API. Request approval for <code>user.info.basic</code>, <code>video.upload</code>, and <code>video.list</code>.</li>
          <li>Register this exact Desktop Login Kit callback: <code>{oauth?.redirectUri || 'Loading callback…'}</code></li>
          <li>Set <code>TIKTOK_CLIENT_KEY</code> and <code>TIKTOK_CLIENT_SECRET</code> in the studio's <code>.env</code>, then restart the server. Keep the secret out of browser code.</li></ol>
        <p>After authorization, this studio saves the account connection privately and renews its tokens automatically. Reconnecting keeps the same account so existing uploads retain their destination.</p>
        <p>Uploads start here; review and final publishing happen in TikTok. Public Direct Post requires a qualifying approved app or an approved publishing provider. TikTok excludes private team utilities from Direct Post.</p>
        <a href="https://developers.tiktok.com/docs/en/login-kit-desktop" target="_blank" rel="noreferrer">TikTok app setup guide <ExternalLink size={13}/></a>
      </details>
      <form className="instagram-compose" onSubmit={e => { e.preventDefault(); void action(submit); }}><fieldset disabled={working}>
        <label>Project<select aria-label="TikTok project" value={projectId} onChange={e => setProjectId(e.target.value)}><option value="">Choose a project</option>{projects.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
        <label>Finished export<select aria-label="TikTok export" value={exportId} onChange={e => { setExportId(e.target.value); setConsent(false); }}><option value="">Choose a TikTok copy</option>{project?.exports.filter(e => e.mode === 'final').map(e => <option key={e.id} value={e.id}>{e.target === 'tiktok' ? 'TikTok copy' : 'Final export'} · {Math.round(e.duration)}s · {new Date(e.createdAt).toLocaleString()}</option>)}</select></label>
        <p className="instagram-note">Use <strong>Render TikTok copy</strong> in the Workbench first. It removes the studio watermark and reuses existing narration. Review source visuals and music before uploading.</p>
        <label>Caption to copy<textarea aria-label="TikTok caption" rows={4} maxLength={2200} value={caption} onChange={e => setCaption(e.target.value)}/><small>{caption.length} / 2,200 · Inbox uploads do not set the caption automatically.</small></label>
        <details className="tiktok-experiment" open><summary>What are we testing?</summary><div className="tiktok-experiment-fields">
          <label>Content pillar<input value={experiment.pillar} maxLength={80} onChange={e => changeExperiment('pillar', e.target.value)}/></label>
          <label>Hook type<select aria-label="Hook type" value={experiment.hookType} onChange={e => changeExperiment('hookType', e.target.value)}>{['problem', 'question', 'demo', 'list', 'story', 'other'].map(v => <option key={v}>{v}</option>)}</select></label>
          <label>Experiment<input placeholder="e.g. opening-hook-01" value={experiment.experiment} maxLength={80} onChange={e => changeExperiment('experiment', e.target.value)}/></label>
          <label>Variant<input placeholder="e.g. problem-first" value={experiment.variant} maxLength={80} onChange={e => changeExperiment('variant', e.target.value)}/></label>
          <label>Call to action<input value={experiment.cta} maxLength={160} onChange={e => changeExperiment('cta', e.target.value)} placeholder="e.g. Save this tool for later"/></label>
          <label>Hypothesis<textarea rows={2} value={experiment.hypothesis} maxLength={500} onChange={e => changeExperiment('hypothesis', e.target.value)} placeholder="Change one thing. Which metric should improve?"/></label>
        </div><p className="instagram-note">The selected export's script, voice, music, and duration are saved with these tags. Later edits to the project won't change the record.</p></details>
        <label>When to upload<select aria-label="Upload timing" value={scheduled ? 'later' : 'now'} onChange={e => setScheduled(e.target.value === 'later')}><option value="now">Upload now</option><option value="later">Schedule inbox delivery</option></select></label>
        {scheduled && <label>Upload time ({Intl.DateTimeFormat().resolvedOptions().timeZone})<input type="datetime-local" required value={scheduledAt} onChange={e => setScheduledAt(e.target.value)}/></label>}
        <label className="instagram-check"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)}/> I reviewed this video and authorize its upload. I'll finish publishing in TikTok and set its AI, commercial-content, and music disclosures there.</label>
        <p className="instagram-note">Scheduling controls inbox delivery, not public posting time. Keep the studio running and this computer awake; overdue uploads run when it restarts.</p>
        {existing ? <p>This export already has an upload: <strong>{existing.status}</strong>. Manage it below.</p> : <button className="button primary" type="submit" disabled={working || !connection?.verified || !artifact || !consent}><Upload size={16}/>{scheduled ? 'Schedule inbox upload' : 'Upload to TikTok inbox'}</button>}
      </fieldset><div className="instagram-preview">{artifact ? <video key={artifact.video} src={media(artifact.video)} controls playsInline aria-label="TikTok video preview"/> : <div className="empty-state"><Upload size={30}/><p>Choose a finished TikTok copy.</p></div>}</div></form>
      <section className="instagram-history"><h2>Upload history</h2>{!posts.length && <p className="muted">No TikTok uploads yet.</p>}{posts.map(post => <article key={post.id}><div><strong>{post.projectTitle}</strong><span className="chip">{post.status}</span><p>{post.message}</p><small>Upload: {new Date(post.scheduledAt).toLocaleString()} · Export {post.exportId.slice(0, 8)}</small><small>{post.experiment.experiment || 'No experiment'} / {post.experiment.variant || 'No variant'} · {post.creative.duration.toFixed(1)}s · {post.creative.music}</small><details><summary>Caption & creative record</summary><p className="instagram-caption">{post.caption || '(No caption)'}</p><button className="button outline compact" disabled={working} onClick={() => void action(async () => { await navigator.clipboard.writeText(post.caption); setNotice('Caption copied. Paste it when finishing the post in TikTok.'); })}><Copy size={14}/> Copy caption</button><p>Hook: {post.creative.hook}</p><p>Voice: {post.creative.voiceId} / {post.creative.voiceModel}</p><p>Script configuration: {post.creative.scriptProvider} / {post.creative.scriptModel || 'manual'}</p><p>Hypothesis: {post.experiment.hypothesis || 'Not recorded'}</p></details>
        {['inbox', 'processing', 'uncertain', 'published'].includes(post.status) && <LinkVideo disabled={working} onSubmit={(videoId) => action(() => postAction(post.id, 'link', { videoId, confirmed: true }))}/>}
      </div><div className="instagram-post-actions">{post.status === 'queued' && <button className="button outline compact" disabled={working} onClick={() => void action(() => postAction(post.id, 'cancel'))}>Cancel</button>}{['cancelled', 'failed'].includes(post.status) && <button className="button outline compact" disabled={working || !connection?.verified} onClick={() => void action(() => postAction(post.id, 'retry'))}>Queue again now</button>}{post.publishId && ['processing', 'inbox', 'uncertain', 'published'].includes(post.status) && <button className="button outline compact" disabled={working || post.nextCheckAt > Date.now()} onClick={() => void action(() => postAction(post.id, 'check'))}>Check TikTok status</button>}</div></article>)}</section>
    </> : <>
      <p className="page-intro">Use your own results to test hooks, pacing, voices, and music. These are observational comparisons, not proof that one creative choice caused better results.</p>
      <div className="tiktok-report-controls"><label>Compare at<select aria-label="Comparison age" value={window} onChange={e => setWindow(e.target.value as PerformanceReport['window'])}><option value="24h">24 hours after posting (±6h)</option><option value="7d">7 days after posting (±12h)</option><option value="latest">Latest observation · mixed ages</option></select></label><label>Group by<select aria-label="Group performance" value={group} onChange={e => setGroup(e.target.value)}>{[['hook','Hook type'],['format','Recorded story format'],['visuals','Recorded visual treatment'],['pillar','Content pillar'],['duration','Duration'],['voice','Voice'],['music','Music'],['model','Script configuration'],['variant','Experiment / variant']].map(([id,label]) => <option key={id} value={id}>{label}</option>)}</select></label><button className="button outline compact" disabled={working} onClick={() => void action(async () => { await api('/api/tiktok/metrics/sync', {}); await refreshReport(); })}><RefreshCw size={14}/> Refresh metrics</button><a className="button outline compact" href="/api/tiktok/metrics/export" download><Download size={14}/> Export data</a></div>
      {report ? <>
        <p className="tiktok-report-note">{report.eligible} of {report.total} linked videos have an API observation in this window. {report.sync.lastAt ? `Last collection: ${new Date(report.sync.lastAt).toLocaleString()}.` : 'No collection yet.'} {report.sync.nextAt > Date.now() ? `Next collection after ${new Date(report.sync.nextAt).toLocaleTimeString()}.` : ''}</p>
        {report.sync.error && <p className="alert error">{report.sync.error}</p>}
        <div className="tiktok-table-scroll"><table className="tiktok-table"><caption>Creative comparisons · engagement = (likes + comments + shares) / views</caption><thead><tr><th>Group</th><th>Videos</th><th>Views</th><th>Engagement</th><th>Share rate</th><th>Evidence</th></tr></thead><tbody>{report.groups.map(g => <tr key={g.name}><th>{g.name}</th><td>{g.videos}</td><td>{number(g.views)}</td><td>{percent(g.engagement)}</td><td>{percent(g.share)}</td><td>{g.videos < 5 ? 'Small sample' : 'Explore in another test'}</td></tr>)}</tbody></table></div>
        {!report.groups.length && <div className="tiktok-empty"><BarChart3 size={26}/><h3>No comparable results yet</h3><p>Publish a video, link its public TikTok ID if needed, and keep collection running. A 24-hour comparison needs an actual observation near that age; nothing is backfilled.</p></div>}
        <section className="tiktok-results"><h2>Video results</h2>{report.rows.map(row => <ResultRow key={row.video.id} row={row} working={working} onManual={input => action(async () => { await api(`/api/tiktok/videos/${row.video.id}/metrics`, input); await refreshReport(); setNotice('TikTok Studio observation saved separately from API counts.'); })}/>)}</section>
        <details className="instagram-setup"><summary>How to use these results</summary><p>Compare share rate and engagement at the same age. Enter average watch time and completion from TikTok Studio to test whether your opening and pacing hold attention. Save and follow rates help evaluate the CTA. Change one factor per experiment, record a hypothesis, and repeat across several videos before deciding.</p><p>API counts are cumulative snapshots. Watch time, completion, saves, profile visits, and video-attributed followers are manual entries; account follower changes are not treated as conversions. Blank means unknown. Refreshes run hourly for the first 30 days while the studio is running.</p><p>Editing a video inside TikTok can change its creative treatment. Record those edits in the manual observation notes; saved studio settings describe the uploaded export.</p></details>
      </> : <p role="status">Loading performance…</p>}
    </>}
  </section>;
}

function LinkVideo({ disabled, onSubmit }: { disabled: boolean; onSubmit: (id: string) => Promise<void> }) {
  const [id, setId] = useState(''), [confirmed, setConfirmed] = useState(false);
  return <details><summary>Link a published video</summary><form className="tiktok-link-form" onSubmit={e => { e.preventDefault(); if (confirmed) void onSubmit(id); }}><label>Public TikTok video ID<input value={id} onChange={e => setId(e.target.value)} pattern="[0-9]{10,30}" required placeholder="Digits after /video/ in its URL" disabled={disabled}/></label><label className="tiktok-checkbox"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} disabled={disabled}/> This is the video created from this export.</label><button className="button outline compact" disabled={disabled || !confirmed}>Verify and link video</button></form></details>;
}
function ResultRow({ row, working, onManual }: { row: PerformanceRow; working: boolean; onManual: (input: unknown) => Promise<void> }) {
  const manualRates = metricRates(row.manual, row.video.duration);
  return <article><div className="tiktok-result-heading"><h3>{row.video.title || row.post.projectTitle}</h3>{row.video.url && <a href={row.video.url} target="_blank" rel="noreferrer">View TikTok <ExternalLink size={13}/></a>}</div><small>Published {new Date(row.video.publishedAt).toLocaleString()} · {row.ageHours.toFixed(1)}h old · {row.post.experiment.hookType} hook · {row.video.duration}s</small>
    <dl className="tiktok-metrics">{[['Views',number(row.snapshot?.views)],['Likes',number(row.snapshot?.likes)],['Comments',number(row.snapshot?.comments)],['Shares',number(row.snapshot?.shares)],['Engagement',percent(row.rates.engagement)],['Share rate',percent(row.rates.share)]].map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    <p className="tiktok-report-note">{row.snapshot ? `API observation: ${new Date(row.snapshot.observedAt).toLocaleString()}` : 'No API observation in this age window.'}</p>
    {row.manual && <div className="tiktok-manual-summary"><strong>TikTok Studio · manual observation {new Date(row.manual.observedAt).toLocaleString()}</strong><p>Average watch: {row.manual.avgWatchSeconds === undefined ? '—' : `${row.manual.avgWatchSeconds}s`} · Watch / length: {percent(manualRates.watchRatio)} · Completion: {percent(row.manual.completionPct)} · Save rate: {percent(manualRates.save)} · Follow rate: {percent(manualRates.follow)}</p><p>Profile visits: {number(row.manual.profileVisits)} · Views at observation: {number(row.manual.views)}</p>{row.manual.notes && <p>{row.manual.notes}</p>}</div>}
    <details><summary>Add TikTok Studio metrics</summary><ManualMetricsForm disabled={working} onSubmit={onManual}/></details>
  </article>;
}
function ManualMetricsForm({ disabled, onSubmit }: { disabled: boolean; onSubmit: (input: unknown) => Promise<void> }) {
  return <form className="tiktok-manual-form" onSubmit={e => {
    e.preventDefault(); const data = new FormData(e.currentTarget); const input: Record<string, unknown> = { observedAt: new Date(String(data.get('observedAt'))).toISOString(), notes: String(data.get('notes') || '') };
    for (const key of ['views','likes','comments','shares','saves','avgWatchSeconds','completionPct','retention3sPct','retention6sPct','followersGained','profileVisits']) { const value = data.get(key); if (value !== null && value !== '') input[key] = Number(value); }
    void onSubmit(input);
  }}><fieldset disabled={disabled}><label>Observed at (local time)<input name="observedAt" type="datetime-local" required defaultValue={localDate()}/></label><div className="tiktok-experiment-fields">{[['views','Views at observation'],['avgWatchSeconds','Average watch time (seconds)'],['completionPct','Watched full video (%)'],['retention3sPct','Retention at 3 seconds (%) — if available'],['retention6sPct','Retention at 6 seconds (%) — if available'],['saves','Saves'],['followersGained','Followers from this video'],['profileVisits','Profile visits from this video'],['likes','Likes'],['comments','Comments'],['shares','Shares']].map(([name,label]) => <label key={name}>{label}<input type="number" name={name} min={0} max={name.endsWith('Pct') ? 100 : undefined} step={(name === 'avgWatchSeconds' || name.endsWith('Pct')) ? '0.01' : '1'} required={name === 'views'} placeholder="Unknown"/></label>)}</div><label>Notes / edits made in TikTok<textarea name="notes" maxLength={500} rows={2}/></label><p className="instagram-note">Enter metrics for this video from the same observation time. Leave unavailable fields blank; don't substitute account-wide follower changes.</p><button className="button outline compact">Save observation</button></fieldset></form>;
}
