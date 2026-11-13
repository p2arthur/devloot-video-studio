import { useEffect, useState } from 'react';
import { ArrowRight, CalendarDays, Check, Download, ExternalLink, RefreshCw } from 'lucide-react';
import {
  episodeStatus, followsPerThousand, formatLabels, sprintPlatformName, vancouverOffset, vancouverTimeZone,
  type Sprint as SprintPlan, type SprintEpisode, type EpisodeReview, type InstagramObservation, type SprintPlatform,
} from '../shared/sprint';

type Progress = { projectId?: string; scriptReady: boolean; finalReady: boolean; reviewedCurrent: boolean; video?: string; hasVisual: boolean; blogDraft?: string };
type Response = { sprint: SprintPlan; projects: Record<string, Progress> };
async function request<T>(url: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Could not update the sprint.'); return data;
}
const time = (at: string) => new Intl.DateTimeFormat('en-US',{ timeZone: vancouverTimeZone, hour: 'numeric', minute: '2-digit' }).format(new Date(at));
const day = (at: string) => new Intl.DateTimeFormat('en-CA',{ timeZone: vancouverTimeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(at));
const local = (at: string) => `${day(at)}T${new Intl.DateTimeFormat('en-GB',{ timeZone: vancouverTimeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23' }).format(new Date(at))}`;
const media = (path: string) => '/artifacts/' + path.split('/').map(encodeURIComponent).join('/');

type SprintSelection = SprintPlatform | 'instagram2';
const sprintSelections = { tiktok: 'Sprint 1 · TikTok', instagram: 'Sprint 1 · Instagram', instagram2: 'Sprint 2 · Instagram' };

export function Sprint({ plan, onPlan, onOpen, onPublish }: {
  plan: SprintSelection; onPlan: (plan: SprintSelection) => void;
  onOpen: (id: string) => void; onPublish: (platform: SprintPlatform, id: string) => void;
}) {
  const platform = plan === 'instagram2' ? 'instagram' : plan;
  const name = sprintPlatformName[platform];
  const query = `?platform=${platform}${plan === 'instagram2' ? '&sprint=2' : ''}`;
  const endpoint = `/api/sprint${query}`;
  const [data,setData] = useState<Response | null>(null), [selected,setSelected] = useState('');
  const [working,setWorking] = useState(false), [error,setError] = useState('');
  const refresh = async () => setData(await request<Response>(endpoint));
  useEffect(() => { let disposed = false; void request<Response>(endpoint).then(d => { if (!disposed) setData(d); }).catch(e => { if (!disposed) setError(e.message); }); return () => { disposed = true; }; }, [endpoint]);
  async function action(fn: () => Promise<void>) { setWorking(true); setError(''); try { await fn(); } catch(e) { setError((e as Error).message); } finally { setWorking(false); } }
  async function update(id: string, fields: object) { await request(`/api/sprint/episodes/${id}${query}`,'PATCH',{ revision: data!.sprint.revision, ...fields }); await refresh(); }
  if (!data) return <section className="page-content"><h1>{sprintSelections[plan]}</h1><p role="status">{error || 'Loading the launch calendar…'}</p></section>;
  const episode = data.sprint.episodes.find(e => e.id === selected) ?? data.sprint.episodes[0];
  const progress = data.projects[episode.id];
  const scheduledEpisodes = data.sprint.episodes.filter(e => e.plannedAt).sort((a,b) => Date.parse(a.plannedAt) - Date.parse(b.plannedAt));
  const ordered = [...scheduledEpisodes, ...data.sprint.episodes.filter(e => !e.plannedAt)];
  const episodeDay = (e: SprintEpisode) => e.plannedAt ? day(e.plannedAt) : '';
  const days = [...new Set(ordered.map(episodeDay))];
  const completed = data.sprint.episodes.filter(e => e.publishedUrl).length;
  const scheduled = data.sprint.episodes.filter(e => e.scheduledUrl && !e.publishedUrl).length;
  const dateRange = scheduledEpisodes.length ? new Intl.DateTimeFormat('en-US', { timeZone: vancouverTimeZone, dateStyle: 'medium' })
    .formatRange(new Date(scheduledEpisodes[0].plannedAt), new Date(scheduledEpisodes.at(-1)!.plannedAt)) : 'No posting dates yet';
  return <section className="page-content sprint-page">
    <div className="page-heading"><div><span className="eyebrow">DEV RADAR / LAUNCH PROGRAM</span><h1>{data.sprint.title}<span className="sprint-count">{completed} / {data.sprint.episodes.length} posted{scheduled ? ` · ${scheduled} scheduled` : ''}</span></h1><p className="page-intro">{platform === 'tiktok' ? 'Repository discoveries with quickstart guides linked from the bio.' : 'Instagram briefs, renders, and publishing plans.'}</p></div><CalendarDays size={32}/></div>
    <div className="sprint-actions" role="group" aria-label="Sprint plan">
      {(['tiktok', 'instagram', 'instagram2'] as const).map(value => <button key={value} type="button" aria-pressed={plan === value} className={`button compact ${plan === value ? 'primary' : 'outline'}`} disabled={working} onClick={() => onPlan(value)}>{sprintSelections[value]}</button>)}
    </div>
    <div className="sprint-toolbar"><span><strong>{dateRange}</strong> · Vancouver (UTC−7)</span><a className="button outline compact" href={`/api/sprint/calendar.ics${query}`} download><Download size={15}/> Calendar + metric reviews</a><a href={`/api/sprint/export${query}`} download>Export briefs</a><button className="icon-button" aria-label="Refresh sprint" disabled={working} onClick={() => void action(refresh)}><RefreshCw size={17}/></button></div>
    <p className="sprint-schedule-note">{platform === 'tiktok' ? 'Use TikTok Studio to schedule public posts. The local uploader delivers MP4s to your TikTok inbox.' : 'Use the Instagram publisher or finish posting in Instagram.'} The calendar records planned posting and review times.</p>
    {error && <p className="alert error" role="alert">{error}</p>}
    {platform === 'instagram' && <ReelObservations episodes={data.sprint.episodes} working={working} onSave={(id, observation) => action(async () => {
      const sprint = await request<SprintPlan>(`/api/sprint/episodes/${id}/instagram-observations${query}`, 'POST', { revision: data.sprint.revision, observation });
      setData({ ...data, sprint });
    })}/>}
    <div className="sprint-layout"><div className="sprint-calendar" aria-label="Sprint posting calendar">
      {days.map(date => <section className="sprint-day" key={date}><h2>{date ? new Intl.DateTimeFormat('en-US',{ timeZone: vancouverTimeZone, weekday:'long',month:'short',day:'numeric' }).format(new Date(date+'T12:00:00'+vancouverOffset)) : 'Unscheduled'}</h2>{ordered.filter(e => episodeDay(e) === date).map(e => {
        const status = data.projects[e.id];
        return <button key={e.id} className={`sprint-slot ${e.id === episode.id ? 'selected' : ''}`} onClick={() => setSelected(e.id)} aria-pressed={e.id === episode.id}><span className="sprint-slot-time">{e.plannedAt ? time(e.plannedAt) : 'TBD'}<small>EP {String(e.number).padStart(2,'0')}</small></span><span><strong>{e.title}</strong><small>{e.repo}</small><em>{formatLabels[e.format]}</em></span><span className="sprint-slot-status">{episodeStatus(e, status.finalReady && status.reviewedCurrent)}<ArrowRight size={14}/></span></button>;
      })}</section>)}
    </div><aside className="sprint-brief" aria-label="Selected episode brief">
      <div className="eyebrow">EPISODE {String(episode.number).padStart(2,'0')} · {formatLabels[episode.format]}</div><h2>{episode.title}</h2><a href={`https://github.com/${episode.repo}`} target="_blank" rel="noreferrer">{episode.repo} <ExternalLink size={13}/></a>
      <p>{episode.angle}</p><div className="sprint-actions"><button className="button primary" disabled={working} onClick={() => void action(async () => { const p = await request<{ id: string }>(`/api/sprint/episodes/${episode.id}/prepare${query}`,'POST',{}); await refresh(); onOpen(p.id); })}>{episode.projectId ? 'Open in Workbench' : 'Prepare project'}<ArrowRight size={16}/></button>{episode.projectId && !episode.scheduledUrl && <button className="button outline" disabled={working} onClick={() => onPublish(platform, episode.projectId!)}>{platform === 'tiktok' ? 'TikTok inbox upload' : 'Instagram publisher'}</button>}
        {episode.scheduledUrl && <a className="button outline" href={episode.scheduledUrl} target="_blank" rel="noreferrer">Open scheduled video <ExternalLink size={14}/></a>}</div>
      <p className="sprint-status-line">Script: {progress.scriptReady ? 'drafted' : 'to write'} · Picture: {progress.hasVisual ? 'custom scene visuals' : 'GitHub README scroll'} · Current {name} copy: {progress.finalReady ? 'rendered' : 'to render'}</p>
      <fieldset disabled={working} className="sprint-hooks"><legend>Choose the opening</legend>{episode.hooks.map((hook,i) => <label key={i} className={i === episode.selectedHook ? 'chosen' : ''}><input type="radio" name="sprint-hook" checked={i === episode.selectedHook} onChange={() => void action(() => update(episode.id,{ selectedHook:i }))}/><span><strong>{hook.line}</strong><small>{hook.headline}</small></span></label>)}<small>Changing the opening updates the brief. Generate the script again to apply it; existing narration stays intact until then.</small></fieldset>
      <h3>Companion article</h3><p>{episode.guideUrl ? <a href={episode.guideUrl} target="_blank" rel="noreferrer">Read published quickstart <ExternalLink size={13}/></a> : progress.blogDraft ? <a href={media(progress.blogDraft)} target="_blank" rel="noreferrer">Read current blog draft <ExternalLink size={13}/></a> : 'Generate the in-depth article from this episode’s Workbench.'}</p>
      <h3>Visual direction</h3><p>{progress.hasVisual || plan === 'instagram2' ? episode.proof : 'Scroll the pinned GitHub README through the sections supporting the narration. Keep the repository visible behind the word-highlighted captions.'}</p><h3>Keep the claim honest</h3><p>{episode.caveat}</p><h3>Closing invitation</h3><p>{episode.cta}</p>
      <details><summary>Pinned research & caption</summary><p>Checked {new Date(episode.source.checkedAt).toLocaleDateString()} · License: {episode.source.license || 'unverified'} · Commit {episode.source.commit.slice(0,8)}</p><a href={episode.source.url} target="_blank" rel="noreferrer">Read pinned README <ExternalLink size={13}/></a><blockquote>{episode.source.excerpt}</blockquote><p className="instagram-caption">{episode.caption}</p><button className="button outline compact" onClick={() => void action(async () => { await navigator.clipboard.writeText(episode.caption); })}>Copy caption</button></details>
      <EpisodeForm platform={platform} key={`${episode.id}-${data.sprint.revision}`} episode={episode} working={working} reviewedCurrent={progress.reviewedCurrent} onSave={fields => action(() => update(episode.id,fields))}/>
      {progress.video && <><h3>Opening preview</h3><video controls playsInline src={media(progress.video.replace(/video\.mp4$/,'opening-preview.mp4'))}/></>}
    </aside></div>
    <section className="sprint-runbook"><h2>Daily execution</h2><ol>
      <li>Review the final video, caption, and source claims for each slot. {platform === 'tiktok' && 'Check the repo and guide from the profile bio.'}</li>
      <li>Schedule or publish in {name}. Record the public URL after the post goes live.</li>
      <li>Check performance at 24 hours and seven days from publication. Compare similar post ages and keep notes on creative changes.</li>
    </ol></section>
  </section>;
}

const followPromptLabel = { yes: 'Yes', no: 'No', unknown: 'Unknown' };

function ReelObservations({ episodes, working, onSave }: {
  episodes: SprintEpisode[];
  working: boolean;
  onSave: (id: string, observation: InstagramObservation) => Promise<void>;
}) {
  const [selected, setSelected] = useState('');
  const published = episodes.filter(e => e.publishedUrl);
  const episode = published.find(e => e.id === selected) ?? published[0];
  const rows = published.flatMap(e => (e.instagramObservations ?? []).map(observation => ({ episode: e, observation })))
    .sort((a, b) => b.observation.observedAt.localeCompare(a.observation.observedAt) || b.observation.reach - a.observation.reach);

  return <details className="sprint-observations">
    <summary>Follower conversion · {rows.length} {rows.length === 1 ? 'observation' : 'observations'}</summary>
    <p>Record accounts reached and Reel follows from the same Insights report. Compare follows per 1,000 reached at 24 hours after publication.</p>
    {rows.length > 0 && <div className="sprint-observation-table"><table aria-label="Reel follower conversion">
      <thead><tr><th scope="col">Reel</th><th scope="col">Observed (Vancouver)</th><th scope="col">Age</th><th scope="col">Reach</th><th scope="col">Follows</th><th scope="col">Follows / 1,000</th><th scope="col">Follow prompt</th></tr></thead>
      <tbody>{rows.map(({ episode: e, observation }) => {
        const age = (Date.parse(observation.observedAt) - Date.parse(observation.publishedAt)) / 3_600_000;
        return <tr key={`${e.id}-${observation.observedAt}`}>
          <th scope="row"><a href={e.publishedUrl} target="_blank" rel="noreferrer">{e.repo.split('/')[1]}</a></th>
          <td>{day(observation.observedAt)} {time(observation.observedAt)}</td>
          <td>{age.toFixed(1)}h</td><td>{observation.reach.toLocaleString()}</td><td>{observation.follows}</td>
          <td>{followsPerThousand(observation)?.toFixed(1) ?? '—'}</td><td>{followPromptLabel[observation.followPrompt]}</td>
        </tr>;
      })}</tbody>
    </table></div>}
    {episode ? <form className="sprint-review" onSubmit={event => {
      event.preventDefault();
      const values = new FormData(event.currentTarget);
      const timestamp = (name: string) => new Date(String(values.get(name)) + vancouverOffset).toISOString();
      void onSave(episode.id, {
        publishedAt: timestamp('publishedAt'),
        observedAt: timestamp('observedAt'),
        reach: Number(values.get('reach')),
        follows: Number(values.get('follows')),
        followPrompt: values.get('followPrompt') as InstagramObservation['followPrompt'],
      });
    }}><fieldset disabled={working}>
      <legend>Record an observation</legend>
      <label>Published Reel<select value={episode.id} onChange={event => setSelected(event.target.value)}>
        {published.map(e => <option key={e.id} value={e.id}>{e.repo.split('/')[1]} · {e.title}</option>)}
      </select></label>
      <div className="sprint-observation-fields" key={episode.id}>
        <label>Published at (Vancouver)<input name="publishedAt" type="datetime-local" required defaultValue={episode.plannedAt ? local(episode.plannedAt) : ''}/></label>
        <label>Observed at (Vancouver)<input name="observedAt" type="datetime-local" required defaultValue={local(new Date().toISOString())}/></label>
        <label>Accounts reached<input name="reach" type="number" required min={0}/></label>
        <label>Follows from this Reel<input name="follows" type="number" required min={0}/></label>
        <label>Asked viewers to follow?<select name="followPrompt" defaultValue="unknown">
          <option value="unknown">Unknown</option><option value="yes">Yes</option><option value="no">No</option>
        </select></label>
      </div>
      <button className="button outline compact"><Check size={15}/> Save observation</button>
    </fieldset></form> : <p>Link a published Reel in its episode to start recording Insights.</p>}
  </details>;
}

function EpisodeForm({ platform, episode, working, reviewedCurrent, onSave }: { platform: SprintPlatform; episode: SprintEpisode; working: boolean; reviewedCurrent: boolean; onSave: (fields: object) => Promise<void> }) {
  const [review,setReview] = useState(episode.review);
  return <form className="sprint-review" onSubmit={e => { e.preventDefault(); const values = new FormData(e.currentTarget); const entered = String(values.get('plannedAt')); void onSave({ review, notes: String(values.get('notes')), publishedUrl: String(values.get('publishedUrl')), ...(platform === 'tiktok' ? { scheduledUrl: String(values.get('scheduledUrl')) } : {}), plannedAt: entered ? new Date(entered+vancouverOffset).toISOString() : '' }); }}><fieldset disabled={working}><legend>Production review</legend><p>{reviewedCurrent ? 'Review matches the current project.' : 'Review the current render before marking this ready.'}</p>{([['claims','Every claim checked against the sources'],['opening','First eight seconds clear on a phone'],['visuals','Repository view is accurate and readable'],['audio','Narration and music reviewed'],['captions','Caption timing and safe areas reviewed']] as [keyof EpisodeReview,string][]).map(([key,label]) => <label className="sprint-check" key={key}><input type="checkbox" checked={review[key]} onChange={e => setReview(old => ({ ...old,[key]:e.target.checked }))}/>{label}</label>)}<label>Planned public posting time (Pacific time, UTC−7)<input name="plannedAt" type="datetime-local" min="2026-11-08T00:00" defaultValue={episode.plannedAt ? local(episode.plannedAt) : ''}/></label><label>Notes<textarea name="notes" maxLength={3000} rows={3} defaultValue={episode.notes}/></label>{platform === 'tiktok' && <label>Scheduled TikTok URL<input name="scheduledUrl" type="url" placeholder="https://www.tiktok.com/@…/video/…" defaultValue={episode.scheduledUrl}/></label>}<label>Published {sprintPlatformName[platform]} URL<input name="publishedUrl" type="url" placeholder={platform === 'tiktok' ? 'https://www.tiktok.com/@…/video/…' : 'https://www.instagram.com/reel/…/'} defaultValue={episode.publishedUrl}/></label><button className="button outline compact"><Check size={15}/> Save review & schedule</button></fieldset></form>;
}
