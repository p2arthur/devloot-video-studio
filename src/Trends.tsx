import { useEffect, useState } from 'react';
import { ArrowRight, Bookmark, Check, ExternalLink, Github, LoaderCircle, Pause, Play, Radar, RefreshCw, Search, X } from 'lucide-react';
import type { TrendItem, TrendsResponse } from '../shared/trends';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...options, headers: { 'Content-Type': 'application/json', ...options?.headers } });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Could not update trends. Please try again.');
  return data;
}
const number = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const growth = (value: number | null) => value === null ? '—' : `${value >= 0 ? '+' : ''}${number.format(value)}`;
function ago(at: number) {
  if (!at) return 'Not yet';
  const minutes = Math.max(0, Math.floor((Date.now() - at) / 60_000));
  return minutes < 1 ? 'Just now' : minutes < 60 ? `${minutes}m ago` : `${Math.floor(minutes / 60)}h ago`;
}
type Props = { importing: boolean; onImport: (url: string) => Promise<void>; onOpen: (id: string) => void };
export function Trends({ importing, onImport, onOpen }: Props) {
  const [data, setData] = useState<TrendsResponse | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [ranking, setRanking] = useState<'sixHours' | 'momentum'>('sixHours');
  const [showCovered, setShowCovered] = useState(false);
  useEffect(() => {
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const next = await request<TrendsResponse>('/api/trends');
        if (!disposed) { setData(next); setError(''); }
      } catch (e) { if (!disposed) setError((e as Error).message); }
      finally { if (!disposed) timer = setTimeout(poll, 10_000); }
    };
    void poll();
    return () => { disposed = true; clearTimeout(timer); };
  }, []);
  async function mutate(url: string, method: string, body: unknown) {
    setBusy(true); setError('');
    try {
      await request(url, { method, body: JSON.stringify(body) });
      setData(await request<TrendsResponse>('/api/trends'));
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  const collector = data?.collector;
  const archive = data?.archive;
  const sixHourRanking = ranking === 'sixHours';
  const query = search.toLowerCase().trim();
  const visible = data?.items.filter(repo => {
    if (filter === 'dismissed' ? !repo.dismissed : repo.dismissed) return false;
    if (!showCovered && repo.projectId) return false;
    if (sixHourRanking && (repo.sixHours ?? 0) <= 0) return false;
    if (filter === 'archive' && !repo.archiveSeenAt) return false;
    if (filter === 'saved' && !repo.saved) return false;
    if (filter === 'emerging' && repo.signal !== 'emerging') return false;
    if (filter === 'small' && repo.stars >= 2000) return false;
    return !query || `${repo.fullName} ${repo.description} ${repo.language} ${repo.topics.join(' ')}`.toLowerCase().includes(query);
  }) || [];
  if (sixHourRanking) {
    visible.sort((a, b) => (b.sixHours ?? 0) - (a.sixHours ?? 0) || a.fullName.localeCompare(b.fullName));
  }
  const waiting = !!collector && collector.blockedUntil > Date.now();
  const status = !collector?.enabled ? 'Disabled' : collector.paused ? 'Paused' : collector.running ? 'Collecting' : waiting ? 'Rate limit cooldown' : collector.error ? 'Retry scheduled' : 'Monitoring';
  async function importRepo(repo: TrendItem) {
    setBusy(true);
    try { await onImport(`https://github.com/${repo.fullName}`); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  return <section className="page-content trends-page">
    <div className="page-heading"><div><span className="eyebrow">OPEN SOURCE / DISCOVERY</span><h1>Catch the next find.</h1></div><span className="trend-method"><Radar size={16}/> GitHub data. No AI.</span></div>
    <p className="trend-intro">Follow the repos picking up speed. Save a promising find, then bring it into the studio.</p>
    {error && <div className="trend-message error" role="alert">{error}</div>}
    {!data ? <div className="empty-state" role="status"><LoaderCircle className="spin" size={28}/><h2>Loading your watchlist…</h2></div> : <>
      <section className="collector-panel" aria-label="Collector status">
        <div className="collector-main"><span className="collector-indicator"/><div><strong>{status}</strong><p>{collector!.tracked} repos on the active watchlist · checks every {collector!.intervalMinutes} minutes</p></div><div className="collector-controls">
          <button className="button outline compact" disabled={busy || !collector!.enabled} onClick={() => void mutate('/api/trends/collector', 'PUT', { paused: !collector!.paused })}>{collector!.paused ? <Play size={14}/> : <Pause size={14}/>}{collector!.paused ? 'Resume' : 'Pause'}</button>
          <button className="button outline compact" disabled={busy || collector!.running || collector!.paused || !collector!.enabled || waiting || collector!.nextRun > Date.now()} onClick={() => void mutate('/api/trends/scan', 'POST', {})}><RefreshCw size={14} className={collector!.running ? 'spin' : ''}/> Check now</button>
        </div></div>
        <div className="collector-details"><span>LAST COMPLETE CHECK <b>{ago(collector!.lastRun)}</b></span><span>NEXT CHECK <b>{collector!.paused || !collector!.enabled ? 'Paused' : collector!.running ? 'In progress' : new Date(Math.max(Date.now(), collector!.nextRun, collector!.blockedUntil)).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</b></span><span>MODE <b>{collector!.authMode === 'app' ? `GitHub App · ${collector!.authenticated ? `up to ${collector!.capacity} repos` : 'connecting'}` : collector!.authenticated ? `Token · up to ${collector!.capacity} repos` : 'Limited · no GitHub token'}</b></span></div>
      </section>
      {archive && <section className="archive-panel" aria-label="GH Archive discovery">
        <div><strong>GH Archive discovery</strong><span>{!archive.enabled ? 'Off' : collector!.paused ? 'Paused' : archive.running ? 'Reading hourly archive…' : archive.error ? 'Retry scheduled' : archive.lastSuccess ? 'Hourly discovery on' : 'Waiting for first archive'}</span></div>
        <p>Finds repositories beyond our searches, then verifies them with GitHub. Up to 100 new candidates per archive; archive activity is not a star-growth measurement.</p>
        {archive.lastSuccess > 0 && <div className="archive-details"><span>ARCHIVE HOUR <b>{new Date(archive.lastHour).toISOString().slice(0, 13).replace('T', ' ')}:00 UTC</b></span><span>EVENTS READ <b>{number.format(archive.events)}</b></span><span>CANDIDATE REPOS <b>{number.format(archive.candidateCount)}</b></span><span>AWAITING VERIFICATION <b>{archive.pending}</b></span></div>}
        {archive.enabled && <p>{archive.lastSuccess ? `Last imported ${ago(archive.lastSuccess)}. ` : ''}Archives run about 1–2 hours behind live activity. Missed hours are skipped after downtime.</p>}
        {archive.error && <p className="archive-error" role="status">{archive.error}</p>}
      </section>}
      {collector!.authMode === 'anonymous' && <div className="trend-message">Limited mode supports 10 active repos. For 300-repo tracking every 15 minutes, set <code>GITHUB_TOKEN</code> in <code>.env</code> and restart the server. Public repository read access is enough.</div>}
      {collector!.error && <div className="trend-message error" role="status">{collector!.error}</div>}
      {collector!.warnings.map(message => <div className="trend-message" key={message}>{message}</div>)}
      <div className="trend-toolbar">
        <label className="trend-search"><Search size={17}/><input aria-label="Search repositories" placeholder="Search repos, topics, languages…" value={search} onChange={e => setSearch(e.target.value)}/></label>
        <label className="trend-filter">
          <span className="sr-only">Rank repositories</span>
          <select value={ranking} onChange={e => setRanking(e.target.value === 'sixHours' ? 'sixHours' : 'momentum')}>
            <option value="sixHours">6h star gains</option>
            <option value="momentum">Momentum</option>
          </select>
        </label>
        <label className="trend-filter"><span className="sr-only">Filter repositories</span><select value={filter} onChange={e => setFilter(e.target.value)}><option value="all">All finds</option><option value="emerging">Emerging now</option><option value="small">Under 2,000 stars</option><option value="archive">From GH Archive</option><option value="saved">Saved</option><option value="dismissed">Dismissed</option></select></label>
        <label className="trend-covered"><input type="checkbox" checked={showCovered} onChange={e => setShowCovered(e.target.checked)}/> Show imported</label>
      </div>
      <div className="trend-list-heading"><span>{visible.length} {visible.length === 1 ? 'REPOSITORY' : 'REPOSITORIES'}</span><span>{sixHourRanking ? 'RANKED BY 6H STAR GAINS' : 'RANKED BY OBSERVED MOMENTUM'}</span></div>
      <div className="trend-list">{visible.slice(0, 100).map(repo => <article className="trend-row" key={repo.id}>
        <div className="trend-repo">
          <div className="trend-title">
            <a href={`https://github.com/${repo.fullName}`} target="_blank" rel="noreferrer"><Github size={17}/>{repo.fullName}<ExternalLink size={12}/></a>
            {(!sixHourRanking || repo.signal !== 'new') && <span className={`trend-signal ${repo.signal}`}>{repo.signal === 'new' ? 'Building baseline' : repo.signal}</span>}
          </div>
          <p>{repo.description || 'No description provided.'}</p>
          <div className="trend-meta"><span>{repo.language || 'Mixed languages'}</span><span>{repo.license}</span><span>{number.format(repo.stars)} stars</span><span>{repo.archiveSeenAt ? 'GH Archive' : repo.source}</span><span>{repo.tracking ? 'Active watchlist' : 'Daily rotation'}</span><span title={new Date(repo.checkedAt).toLocaleString()}>Checked {ago(repo.checkedAt)}</span></div>
          {!sixHourRanking && <div className="trend-reason">{!repo.tracking && repo.signal === 'new' ? 'On the daily rotation. Save this repo to prioritize frequent growth checks.' : repo.reason}</div>}
        </div>
        <div className="trend-growth" aria-label="Net star growth"><div><span>~1H</span><strong>{growth(repo.hour)}</strong></div><div><span>~6H</span><strong>{growth(repo.sixHours)}</strong></div><div><span>~24H</span><strong>{growth(repo.day)}</strong></div></div>
        <div className="trend-actions"><button className="button primary compact" disabled={busy || importing} onClick={() => repo.projectId ? onOpen(repo.projectId) : void importRepo(repo)}>{repo.projectId ? <><Check size={14}/> Open project</> : <>Import to studio <ArrowRight size={14}/></>}</button><div><button className={`icon-button ${repo.saved ? 'is-saved' : ''}`} aria-label={`${repo.saved ? 'Unsave' : 'Save'} ${repo.fullName}`} aria-pressed={repo.saved} title={repo.saved ? 'Unsave' : 'Save for later'} disabled={busy} onClick={() => void mutate(`/api/trends/${repo.id}`, 'PATCH', { saved: !repo.saved })}><Bookmark size={17} fill={repo.saved ? 'currentColor' : 'none'}/></button><button className="icon-button" aria-label={`${repo.dismissed ? 'Restore' : 'Dismiss'} ${repo.fullName}`} title={repo.dismissed ? 'Restore to watchlist' : 'Dismiss'} disabled={busy} onClick={() => void mutate(`/api/trends/${repo.id}`, 'PATCH', { dismissed: !repo.dismissed })}>{repo.dismissed ? <RefreshCw size={17}/> : <X size={17}/>}</button></div></div>
      </article>)}</div>
      {!visible.length && <div className="empty-state"><Radar size={34}/><h2>{!data.items.length ? collector!.paused || !collector!.enabled ? 'Collection is paused.' : 'Your first finds are on their way.' : sixHourRanking ? 'No six-hour gains match this view yet.' : 'No repos match this view yet.'}</h2><p>{!data.items.length ? collector!.paused ? 'Resume the collector to discover repositories.' : !collector!.enabled ? 'Set TRENDS_ENABLED=true and restart the server to begin.' : 'The collector discovers candidates automatically while the server runs.' : sixHourRanking ? 'This view shows repos with measured net star gains over roughly six hours. Try another filter or switch to Momentum to see more finds.' : filter === 'archive' ? 'Archive candidates appear here after GitHub verifies their repository details and license.' : 'Try another filter. Emerging signals need at least six hours of observations.'}</p></div>}
      {visible.length > 100 && <p className="muted small">Showing the top 100 matches. Search or filter to narrow the list.</p>}
      <details className="trend-explainer"><summary>How a repo makes the shortlist</summary><p>Searches rotate across new repositories, developer tools, self-hosted apps, automation, TypeScript, Python, and Rust. GitHub Trending adds daily and weekly discoveries. GH Archive adds hourly candidates with star or fork events from at least two distinct accounts. Popularity signals are incomplete and can include bots; all displayed totals are verified through GitHub. Forks, archived repos, and unrecognized licenses are excluded.</p><p>“Emerging” means at least 20 net stars gained over roughly one hour at 3× the preceding five-hour pace. Scores combine hourly growth, acceleration, and relative growth. A dash means there is not enough recent history. Star counts can decrease; growth is net of removed stars.</p><p>Saved repos get tracking priority. The active watchlist is capped; quieter candidates enter a daily rotation (up to 50 checks per scan). A gain of 20 stars since a slower check gives a repo six hours of watchlist priority. New finds also get six hours of priority, after saved and currently growing repos. This is a discovery sample, not a scan of all GitHub repositories.</p></details>
      <p className="trend-footnote">Runs while the studio server is on, even with this tab closed. Your computer must stay awake. No automatic video generation or paid API calls.</p>
    </>}
  </section>;
}
