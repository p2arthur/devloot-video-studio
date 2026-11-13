import { useEffect, useState } from 'react';
import { ExternalLink, Instagram as InstagramIcon, RefreshCw } from 'lucide-react';
import type { Project } from '../shared/types';
import type { InstagramConnection, InstagramLinkedReply, InstagramPost, InstagramReplyProgress } from '../shared/instagram';

async function api<T>(url: string, body?: unknown): Promise<T> {
  const response = await fetch(url, body === undefined ? undefined : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Instagram request failed.');
  return data;
}
const media = (file: string) => `/artifacts/${file.split('/').map(encodeURIComponent).join('/')}`;
const history = () => Promise.all([api<InstagramPost[]>('/api/instagram/posts'), api<InstagramLinkedReply[]>('/api/instagram/linked-replies')]);

function ReplyStatus({ keyword, progress }: { keyword: string; progress: InstagramReplyProgress }) {
  return <p><strong>Comment “{keyword}”</strong> · {progress.message} {progress.sent} DMs sent, {progress.confirmed} public replies.{progress.review > 0 && ` ${progress.review} deliveries need review.`}</p>;
}

export function Instagram({ projects, initialProjectId }: { projects: { id: string; title: string }[]; initialProjectId?: string }) {
  const [connection, setConnection] = useState<InstagramConnection | null>(null);
  const [posts, setPosts] = useState<InstagramPost[]>([]);
  const [linked, setLinked] = useState<InstagramLinkedReply[]>([]);
  const [projectId, setProjectId] = useState(initialProjectId || projects[0]?.id || '');
  const [project, setProject] = useState<Project | null>(null);
  const [exportId, setExportId] = useState('');
  const [captions, setCaptions] = useState<Record<string, string>>({});
  const [guideUrl, setGuideUrl] = useState('');
  const [shareToFeed, setShareToFeed] = useState(true);
  const [isAiGenerated, setIsAiGenerated] = useState(true);
  const [timing, setTiming] = useState('now');
  const [scheduledAt, setScheduledAt] = useState('');
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const artifact = project?.exports.find(e => e.id === exportId);
  const caption = captions[exportId];
  const existing = posts.find(p => p.exportId === exportId && p.accountId === connection?.accountId);

  useEffect(() => {
    let disposed = false;
    void Promise.all([api<InstagramConnection>('/api/instagram/connection'), history()]).then(([account, [posts, linked]]) => {
      if (!disposed) { setConnection(account); setPosts(posts); setLinked(linked); }
    }).catch(e => { if (!disposed) setError(e.message); });
    let polling = false;
    const timer = setInterval(async () => {
      if (polling) return;
      polling = true;
      try { const [posts, linked] = await history(); if (!disposed) { setPosts(posts); setLinked(linked); } }
      catch { if (!disposed) setError('Cannot refresh posting status. Check that the studio server is running.'); }
      finally { polling = false; }
    }, 3000);
    return () => { disposed = true; clearInterval(timer); };
  }, []);
  useEffect(() => {
    let disposed = false;
    setProject(null); setExportId(''); setCaptions({}); setGuideUrl(''); setNotice('');
    if (projectId) void Promise.all([api<Project>(`/api/projects/${projectId}`), api<{ guideUrl?: string }>(`/api/projects/${projectId}/instagram`)]).then(([p, reply]) => {
      if (disposed) return;
      setProject(p); setExportId(p.exports.find(e => e.mode === 'final')?.id || '');
      setGuideUrl(reply.guideUrl || '');
    }).catch(e => { if (!disposed) setError(e.message); });
    return () => { disposed = true; };
  }, [projectId]);
  useEffect(() => {
    if (!exportId || project?.id !== projectId) return;
    let disposed = false;
    void api<{ caption: string }>(`/api/projects/${projectId}/instagram?exportId=${encodeURIComponent(exportId)}`).then(({ caption }) => {
      if (!disposed) setCaptions(current => current[exportId] === undefined ? { ...current, [exportId]: caption } : current);
    }).catch(e => { if (!disposed) setError(e.message); });
    return () => { disposed = true; };
  }, [project?.id, projectId, exportId]);

  async function action(fn: () => Promise<void>) {
    setWorking(true); setError(''); setNotice('');
    try { await fn(); } catch (e) { setError((e as Error).message); } finally { setWorking(false); }
  }
  async function submit() {
    if (!project || !artifact || caption === undefined || !connection?.verified) return;
    if (timing === 'schedule' && (!scheduledAt || new Date(scheduledAt).getTime() <= Date.now())) throw new Error('Choose a future date and time.');
    const post = await api<InstagramPost>(`/api/projects/${project.id}/instagram`, { accountId: connection.accountId, exportId, caption, shareToFeed, isAiGenerated,
      ...(timing === 'schedule' ? { scheduledAt: new Date(scheduledAt).toISOString() } : {}),
      ...(connection.commentRepliesEnabled && guideUrl.trim() ? { guideUrl: guideUrl.trim() } : {}),
    });
    setPosts(old => [post, ...old.filter(p => p.id !== post.id)]);
    setNotice(timing === 'schedule' ? 'Reel scheduled. Keep the studio running and this computer awake.' : 'Reel queued. Uploading and processing may take several minutes.');
  }
  async function postAction(id: string, operation: string) {
    const post = await api<InstagramPost>(`/api/instagram/posts/${id}/${operation}`, {});
    setPosts(old => old.map(p => p.id === id ? post : p));
  }

  return <section className="page-content instagram-page">
    <div className="page-heading"><div><span className="eyebrow">FROM EXPORT TO INSTAGRAM</span><h1>Publish a Reel</h1></div><InstagramIcon size={26}/></div>
    <p className="page-intro">Choose a finished video, review the caption, and publish now or set a time.</p>
    {error && <p className="alert error" role="alert">{error}</p>}
    {notice && <p className="alert success" role="status">{notice}</p>}
    <div className="instagram-account"><div><strong>{connection?.verified ? `@${connection.username}` : 'Instagram account'}</strong><p>{connection?.message || 'Loading connection…'}</p>{connection && <small>Automatic comment replies {connection.commentRepliesEnabled ? (connection.commentRepliesConfigured ? 'enabled' : 'awaiting Instagram credentials') : 'paused'}</small>}</div><button className="button outline compact" disabled={working || !connection?.configured} onClick={() => void action(async () => { setConnection(await api<InstagramConnection>('/api/instagram/verify', {})); })}><RefreshCw size={15}/> Verify account</button></div>
    {!connection?.configured && <details className="instagram-setup" open><summary>Connect your account</summary><p>Use an Instagram Business or Creator account linked to a Facebook Page. Create a Meta app with Instagram API / Facebook Login for Business, then generate a Page access token with <code>instagram_basic</code>, <code>instagram_content_publish</code>, and <code>pages_read_engagement</code>.</p><p>Set <code>INSTAGRAM_ACCOUNT_ID</code> and <code>INSTAGRAM_PAGE_ACCESS_TOKEN</code> in <code>.env</code>, then restart the studio. Keep tokens out of captions and browser fields.</p><a href="https://developers.facebook.com/docs/instagram-platform/instagram-api-with-facebook-login/" target="_blank" rel="noreferrer">Meta account setup <ExternalLink size={13}/></a></details>}
    <form className="instagram-compose" onSubmit={e => { e.preventDefault(); void action(submit); }}>
      <fieldset disabled={working}>
        <label>Project<select value={projectId} onChange={e => setProjectId(e.target.value)}><option value="">Choose a project</option>{projects.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
        <label>Finished export<select value={exportId} onChange={e => setExportId(e.target.value)}><option value="">Choose a final video</option>{project?.exports.filter(e => e.mode === 'final').map(e => <option key={e.id} value={e.id}>{new Date(e.createdAt).toLocaleString()} · {Math.round(e.duration)}s · {e.id.slice(0, 8)}</option>)}</select></label>
        {project && !project.exports.some(e => e.mode === 'final') && <p className="muted">Generate a full video in the Workbench first. Silent drafts cannot be posted.</p>}
        <label>Caption<textarea rows={6} maxLength={2200} disabled={!artifact || caption === undefined} value={caption ?? ''} onChange={e => {
          const value = e.target.value;
          setCaptions(current => ({ ...current, [exportId]: value }));
        }}/><small>{caption?.length ?? 0} / 2,200 characters</small></label>
        {connection?.commentRepliesEnabled && <label>Published quick-start guide<input type="url" maxLength={600} value={guideUrl} onChange={e => setGuideUrl(e.target.value)} placeholder="https://devloot.xyz/blog/…/"/><small>Required when the Reel asks viewers to comment for a DM. The studio sends this guide and the GitHub link.</small></label>}
        <label className="instagram-check"><input type="checkbox" checked={shareToFeed} onChange={e => setShareToFeed(e.target.checked)}/> Also share to feed</label>
        <label className="instagram-check"><input type="checkbox" checked={isAiGenerated} onChange={e => setIsAiGenerated(e.target.checked)}/> Disclose AI-generated content (including synthetic narration)</label>
        <label>When<select value={timing} onChange={e => setTiming(e.target.value)}><option value="now">Publish now</option><option value="schedule">Schedule for later</option></select></label>
        {timing === 'schedule' && <label>Date and time ({Intl.DateTimeFormat().resolvedOptions().timeZone})<input type="datetime-local" required value={scheduledAt} onChange={e => setScheduledAt(e.target.value)}/></label>}
        <p className="instagram-note">This posts the selected export exactly as previewed. Scheduling runs on this computer; overdue posts run when the studio starts again.</p>
        {existing ? <p role="status">This export already has a post: <strong>{existing.status}</strong>. Manage it below.</p> : <button className="button primary" type="submit" disabled={!artifact || caption === undefined || !connection?.verified || working}>{working ? 'Working…' : timing === 'schedule' ? 'Schedule Reel' : 'Publish Reel now'}</button>}
      </fieldset>
      <div className="instagram-preview">{artifact ? <video key={artifact.video} src={media(artifact.video)} controls playsInline aria-label="Selected Reel preview"/> : <div className="empty-state"><InstagramIcon size={34}/><p>Your finished video will appear here.</p></div>}</div>
    </form>
    <section className="instagram-history"><h2>Posting history</h2>{!posts.length && <p className="muted">No Reels queued yet.</p>}{posts.map(post => <article key={post.id}>
      <div><strong>{projects.find(p => p.id === post.projectId)?.title || 'Project'}</strong><span className="chip">{post.status}</span><p>{post.message}</p><small>{new Date(post.scheduledAt).toLocaleString()} · Account {post.accountId} · Export {post.exportId.slice(0, 8)}</small>{post.mediaId && <small>Media ID: {post.mediaId}</small>}
        {post.commentRule && post.replyProgress && <ReplyStatus keyword={post.commentRule.keyword} progress={post.replyProgress}/>}
        <details><summary>Posted caption</summary><p className="instagram-caption">{post.caption || '(No caption)'}</p></details></div>
      <div className="instagram-post-actions">{post.permalink && <a className="button outline compact" href={post.permalink} target="_blank" rel="noreferrer">View Reel <ExternalLink size={14}/></a>}{post.status === 'queued' && <button className="button outline compact" disabled={working} onClick={() => void action(() => postAction(post.id, 'cancel'))}>Cancel</button>}{['failed', 'cancelled'].includes(post.status) && <button className="button outline compact" disabled={working || !connection?.verified || post.accountId !== connection.accountId} onClick={() => void action(() => postAction(post.id, 'retry'))}>Queue again now</button>}{post.status === 'uncertain' && <button className="button outline compact" disabled={working} onClick={() => void action(() => postAction(post.id, 'check'))}>Check Instagram status</button>}</div>
    </article>)}</section>
    {linked.length > 0 && <section className="instagram-history"><h2>Replies on linked Reels</h2>{linked.map(reel => <article key={reel.permalink}>
      <ReplyStatus keyword={reel.keyword} progress={reel.progress}/>
      <a className="button outline compact" href={reel.permalink} target="_blank" rel="noreferrer">View Reel <ExternalLink size={14}/></a>
    </article>)}</section>}
  </section>;
}
