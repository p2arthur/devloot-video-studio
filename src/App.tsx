import { voiceFingerprint } from '../shared/voice';
import { SpeechSettings } from './SpeechSettings';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, CheckCircle2, ChevronDown, Clapperboard, Download, ExternalLink, FileCode2, Film, FolderOpen, Github, Link, LoaderCircle, Mic2, Plus, RefreshCw, Save, Settings2, SlidersHorizontal, Sparkles, PanelsTopLeft, Trash2, Volume2, X } from 'lucide-react';
import type { Capabilities, Job, Project, Scene } from '../shared/types';
import { Trends } from './Trends';
import { Instagram } from './Instagram';
import { TikTok } from './TikTok';
import { Sprint } from './Sprint';
import { sprintPlatformName, type SprintPlatform } from '../shared/sprint';
import { SceneVisuals } from './SceneVisuals';
import { Radar, BarChart3 } from 'lucide-react';
import { BackgroundMusic } from './BackgroundMusic';
import { BlogArticle } from './BlogArticle';
import { QuickGuide } from './QuickGuide';
import { MotionReels } from './MotionReels';
import { motionCatalog } from '../shared/motion-catalog';
import { motionProjectId, type MotionStyle } from '../shared/motion';
import { videoFrame, videoFrameDataUrl } from '../shared/video-frame';

type Summary = { id: string; title: string; name: string; owner: string; updatedAt: string; exports: number };
type View = 'studio' | 'trends' | 'library' | 'queue' | 'connections' | 'instagram' | 'tiktok' | 'sprint' | 'motion';
async function api<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...options, headers: { 'Content-Type': 'application/json', ...options?.headers } });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
  return data;
}
const media = (file: string) => `/artifacts/${file.split('/').map(encodeURIComponent).join('/')}`;
const seconds = (n: number) => `${Math.floor(n / 60)}:${String(Math.round(n % 60)).padStart(2, '0')}`;
function Modal({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} className="modal" onCancel={close} onClick={e => { if (e.target === e.currentTarget) close(); }}><div className="modal-heading"><h2>{title}</h2><button className="icon-button" aria-label="Close dialog" onClick={close}><X size={20}/></button></div>{children}</dialog>;
}

export function App() {
  const [panel, setPanel] = useState<'scenes' | 'audio' | 'advanced' | null>(null);
  const [view, setView] = useState<View>(() => ['#sprint', '#sprint-instagram', '#sprint-2'].includes(window.location.hash) ? 'sprint' : window.location.hash === '#tiktok' ? 'tiktok' : window.location.hash === '#trends' ? 'trends' : window.location.hash === '#motion' ? 'motion' : 'studio');
  const [motionSelection, setMotionSelection] = useState<{ id: string; style: MotionStyle }>();
  const [sprintPlan, setSprintPlan] = useState<SprintPlatform | 'instagram2'>(() =>
    window.location.hash === '#sprint-2' ? 'instagram2' : window.location.hash === '#sprint-instagram' ? 'instagram' : 'tiktok');
  const [list, setList] = useState<Summary[]>([]);
  const [p, setProject] = useState<Project | null>(null);
  const [health, setHealth] = useState<Capabilities | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selected, setSelected] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [url, setUrl] = useState('');
  const [preview, setPreview] = useState<string | null>(null);
  const [voiceCurrent, setVoiceCurrent] = useState(false);
  const previousJobs = useRef<Job[]>([]);
  const currentJob = jobs.find(j => j.projectId === p?.id && ['running', 'queued'].includes(j.status));
  const locked = working || !!currentJob;
  const scene = p?.scenes[selected] || p?.scenes[0];
  const words = p?.scenes.reduce((sum, s) => sum + s.narration.trim().split(/\s+/).filter(Boolean).length, 0) || 0;
  const characters = p?.scenes.map(s => s.narration.trim()).join('\n\n').length || 0;
  const localSpeech = p?.settings.speechProvider === 'voicestudio';
  const voiceReady = voiceCurrent || (localSpeech ? health?.voicestudio?.installed : health?.elevenlabs);
  const estimatedCost = localSpeech ? 0 : characters / 1000 * (health?.usdPer1k || 0.04);
  const latestExport = p?.exports[0];
  const exportName = latestExport && p
    ? `${p.repository.name}-${latestExport.target ?? (latestExport.mode === 'draft' ? 'draft' : 'instagram')}-${latestExport.id.slice(0, 8)}`
    : '';
  const capture = scene && p?.captures[scene.sectionId];
  useEffect(() => {
    const navigate = () => {
      const hash = window.location.hash;
      if (['#sprint', '#sprint-instagram', '#sprint-2'].includes(hash)) {
        setView('sprint');
        setSprintPlan(hash === '#sprint-2' ? 'instagram2' : hash === '#sprint-instagram' ? 'instagram' : 'tiktok');
      } else if (hash === '#trends') setView('trends');
      else if (hash === '#tiktok') setView('tiktok');
      else if (hash === '#motion') setView('motion');
    };
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);

  async function refreshHealth() { try { setHealth(await api<Capabilities>('/api/health')); } catch (e) { setError((e as Error).message); } }
  async function refreshList() { setList(await api<Summary[]>('/api/projects')); }
  async function openProject(id: string) {
    if (dirty && !window.confirm('Discard unsaved changes and open another project?')) return;
    try { const opened = await api<Project>(`/api/projects/${id}`); setProject(opened); setDirty(false); setSelected(0); setPreview(opened.exports.find(e => e.mode === 'final')?.video || null); setView('studio'); localStorage.setItem('devloot-project', id); } catch (e) { setError((e as Error).message); }
  }
  useEffect(() => {
    void Promise.all([refreshHealth(), refreshList(), api<Job[]>('/api/jobs').then(setJobs)]).catch(e => setError(e.message));
    const id = localStorage.getItem('devloot-project');
    if (id) void api<Project>(`/api/projects/${id}`).then(project => { setProject(project); setPreview(project.exports.find(e => e.mode === 'final')?.video || null); }).catch(() => localStorage.removeItem('devloot-project'));
  }, []);
  useEffect(() => {
    let disposed = false;
    const timer = setInterval(async () => {
      try {
        const next = await api<Job[]>('/api/jobs');
        if (disposed) return;
        const completed = next.find(j => j.projectId === p?.id && ['done', 'failed', 'interrupted'].includes(j.status) && previousJobs.current.some(old => old.id === j.id && ['running', 'queued'].includes(old.status)));
        previousJobs.current = next; setJobs(next);
        if (completed) {
          if (completed.status === 'done' && !dirty) {
            const project = await api<Project>(`/api/projects/${p!.id}`);
            if (disposed) return;
            setProject(project); setSelected(s => Math.min(s, project.scenes.length - 1)); setNotice(completed.message);
            if (['draft', 'final', 'full', 'tiktok', 'full-blog'].includes(completed.kind)) setPreview(project.exports[0]?.video || null);
            void refreshList();
          } else if (completed.status !== 'done') {
            setError(completed.message);
            if (!dirty) setProject(await api<Project>(`/api/projects/${p!.id}`));
          }
        }
      } catch { /* retain visible jobs during a temporary connection loss */ }
    }, 1800);
    return () => { disposed = true; clearInterval(timer); };
  }, [p?.id, dirty]);
  useEffect(() => {
    if (!dirty) return;
    const before = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener('beforeunload', before);
    return () => window.removeEventListener('beforeunload', before);
  }, [dirty]);
  useEffect(() => {
    let disposed = false;
    if (!p?.voice) { setVoiceCurrent(false); return; }
    const input = voiceFingerprint(p);
    void crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(input))).then(buffer => {
      const key = [...new Uint8Array(buffer)].map(b => b.toString(16).padStart(2, '0')).join('');
      if (!disposed) setVoiceCurrent(key === p.voice?.key);
    });
    return () => { disposed = true; };
  }, [p?.scenes, p?.settings.voiceId, p?.settings.voiceModel, p?.settings.speechProvider, p?.voice]);

  function change(fn: (project: Project) => Project) { if (!locked) { setProject(old => old ? fn(old) : old); setDirty(true); setNotice(''); } }
  function changeScene(update: Partial<Scene>) { if (scene) change(old => ({ ...old, scenes: old.scenes.map(s => s.id === scene.id ? { ...s, ...update } : s) })); }
  async function save(): Promise<Project | null> {
    if (!p) return null;
    if (!dirty) return p;
    const saved = await api<Project>(`/api/projects/${p.id}`, { method: 'PUT', body: JSON.stringify({ revision: p.revision, title: p.title, scenes: p.scenes, settings: p.settings }) });
    setProject(saved); setDirty(false); return saved;
  }
  async function saveClick() { setWorking(true); setError(''); try { await save(); setNotice('Changes saved'); await refreshList(); } catch (e) { setError((e as Error).message); } finally { setWorking(false); } }
  async function start(kind: Job['kind']) {
    setWorking(true); setError(''); setNotice('');
    try {
      const saved = await save(); if (!saved) return;
      const job = await api<Job>(`/api/projects/${saved.id}/jobs`, { method: 'POST', body: JSON.stringify({ kind }) });
      setJobs(old => [job, ...old]); previousJobs.current = [job, ...previousJobs.current];
    } catch (e) { setError((e as Error).message); } finally { setWorking(false); }
  }
  async function uploadMusic(file: File) {
    if (file.size > 30 * 1024 * 1024 || !file.size) { setError('Choose an audio file up to 30 MB.'); return; }
    setWorking(true); setError(''); setNotice('');
    try {
      const saved = await save(); if (!saved) return;
      const query = new URLSearchParams({ revision: String(saved.revision), name: file.name });
      const updated = await api<Project>(`/api/projects/${saved.id}/music?${query}`, { method: 'PUT', headers: { 'Content-Type': 'application/octet-stream' }, body: file });
      setProject(updated); setDirty(false); setNotice('Music added. Render the final video to hear the mix.'); await refreshList();
    } catch (e) { setError((e as Error).message); } finally { setWorking(false); }
  }
  async function refreshSources() {
    setWorking(true); setError('');
    try {
      const saved = await save(); if (!saved) return;
      const updated = await api<Project>(`/api/projects/${saved.id}/research`, { method: 'POST', body: JSON.stringify({ revision: saved.revision }) });
      setProject(updated); setDirty(false); setNotice(updated.repository.context?.warnings.length ? 'Sources refreshed. Some community data is unavailable; check the source dates.' : 'Repository sources refreshed. Available views are listed in the scene selector.');
    } catch (e) { setError((e as Error).message); } finally { setWorking(false); }
  }
  async function selectMusic(trackId: string) {
    setWorking(true); setError(''); setNotice('');
    try {
      const saved = await save();
      if (!saved) return;
      const updated = await api<Project>(`/api/projects/${saved.id}/music/selection`, { method: 'POST', body: JSON.stringify({ revision: saved.revision, trackId }) });
      setProject(updated); setDirty(false); setNotice(trackId === 'auto' ? updated.music?.decision?.reason || 'Automatic music selected.' : 'Music selected. Render the final video to hear the new mix.'); await refreshList();
    } catch (error) { setError(error instanceof Error ? error.message : String(error)); } finally { setWorking(false); }
  }
  async function removeMusic() {
    setWorking(true); setError(''); setNotice('');
    try {
      const saved = await save(); if (!saved) return;
      const updated = await api<Project>(`/api/projects/${saved.id}/music?revision=${saved.revision}`, { method: 'DELETE', body: '{}' });
      setProject(updated); setDirty(false); setNotice('Automatic music restored. Use the checkbox to turn music off.'); await refreshList();
    } catch (e) { setError((e as Error).message); } finally { setWorking(false); }
  }
  async function importRepo(event: React.FormEvent) {
    event.preventDefault(); await importUrl(url);
  }
  async function importUrl(repositoryUrl: string) {
    if (dirty && !window.confirm('Discard unsaved changes and import a new repository?')) return;
    setWorking(true); setError('');
    try {
      const project = await api<Project>('/api/projects', { method: 'POST', body: JSON.stringify({ url: repositoryUrl }) });
      setProject(project); setDirty(false); setSelected(0); setPreview(null); setView('studio'); setImportOpen(false); setUrl('');
      localStorage.setItem('devloot-project', project.id); await refreshList();
    } catch (e) { setError((e as Error).message); } finally { setWorking(false); }
  }
  function importClick() { setImportOpen(true); }

  return <div className="app-shell">
    <aside className="sidebar">
      <a href="#" className="wordmark" onClick={e => { e.preventDefault(); setView('studio'); }}><span className="brand-icon"><Film size={22}/></span>devloot<span className="wordmark-dot">.</span></a>
      <div className="sidebar-label">VIDEO STUDIO <span>LOCAL</span></div>
      <nav aria-label="Main navigation">
        {([{ id: 'sprint', label: 'Sprints', icon: CheckCircle2 }, { id: 'studio', label: 'Workbench', icon: Clapperboard }, { id: 'motion', label: 'Motion Reels', icon: PanelsTopLeft }, { id: 'trends', label: 'Trends', icon: Radar }, { id: 'library', label: 'Projects', icon: FolderOpen }, { id: 'queue', label: 'Render queue', icon: Film }, { id: 'instagram', label: 'Instagram', icon: ExternalLink }, { id: 'tiktok', label: 'TikTok', icon: BarChart3 }, { id: 'connections', label: 'Connections', icon: SlidersHorizontal }] as const).map(item => <button key={item.id} className={`nav-item ${view === item.id ? 'active' : ''}`} onClick={() => setView(item.id)}><item.icon size={18}/>{item.label}{item.id === 'queue' && jobs.some(j => ['queued','running'].includes(j.status)) ? <span className="activity-dot"/> : null}</button>)}
      </nav>
      <div className="sidebar-projects"><div className="section-label">RECENT PROJECTS<button className="icon-button" aria-label="New project" onClick={importClick}><Plus size={16}/></button></div>{list.slice(0, 5).map(item => <button className={`project-shortcut ${p?.id === item.id ? 'selected' : ''}`} key={item.id} onClick={() => void openProject(item.id)}><span className="project-initial">{item.name.charAt(0).toUpperCase()}</span><span>{item.name}<small>{item.owner}</small></span></button>)}{!list.length && <p className="sidebar-empty">Your next open-source find starts here.</p>}</div>
      <div className="sidebar-footer"><span className="status-dot"/> RUNNING ON YOUR MACHINE<small>Capture locally. Create freely.</small></div>
    </aside>
    <main className={view === 'studio' && p ? 'studio-main' : undefined}>
      <header className="topbar"><div className="breadcrumb">STUDIO <span>/</span> {view === 'studio' ? 'WORKBENCH' : view === 'motion' ? 'MOTION REELS' : view.toUpperCase()}</div><button className="button dark compact" onClick={importClick} disabled={working}><Plus size={16}/> New video</button></header>
      {error && <div className="alert error" role="alert"><span>{error}</span><button className="icon-button" aria-label="Dismiss error" onClick={() => setError('')}><X size={18}/></button></div>}
      {notice && <div className="alert success" role="status"><CheckCircle2 size={17}/><span>{notice}</span><button className="icon-button" aria-label="Dismiss notification" onClick={() => setNotice('')}><X size={18}/></button></div>}
      {view === 'sprint' && <Sprint key={sprintPlan} plan={sprintPlan} onPlan={setSprintPlan} onOpen={id => void openProject(id)} onPublish={(platform, id) => {
        if (dirty && !window.confirm(`Discard unsaved changes and open ${sprintPlatformName[platform]}?`)) return;
        void api<Project>(`/api/projects/${id}`).then(next => { setProject(next); setDirty(false); setView(platform); }).catch(e => setError(e.message));
      }}/> }
      {view === 'motion' && <MotionReels key={motionSelection && `${motionSelection.id}:${motionSelection.style}`} initialId={motionSelection?.id} initialStyle={motionSelection?.style} voiceReady={!!health?.voicestudio?.installed} onOpenScroll={() => setView('studio')}/>}
      {view === 'tiktok' && <TikTok projects={list} initialProjectId={p?.id}/>}
      {view === 'instagram' && <Instagram projects={list} initialProjectId={p?.id}/>}
      {view === 'trends' && <Trends importing={working} onImport={importUrl} onOpen={id => void openProject(id)}/>}

      {view === 'studio' && !p && <section className="welcome">
        <div className="welcome-copy"><span className="eyebrow"><span className="tiny-square"/> OPEN SOURCE. READY FOR ITS CLOSE-UP.</span><h1>Good repos.<br/>Great <span>stories.</span></h1><p>Turn your next GitHub find into a narrated short.<br/>Real README footage. Your voice. A little motion.</p><button className="button primary large" onClick={importClick}><Github size={20}/> Start with a repository <ArrowRight size={18}/></button><div className="welcome-note">No API key needed for your first silent draft.</div><div className="workflow-strip"><span><b>01</b> Find a repo</span><ArrowRight size={16}/><span><b>02</b> Tell its story</span><ArrowRight size={16}/><span><b>03</b> Make it move</span></div></div>
        <div className="welcome-preview" aria-label="Video format illustration"><div className="preview-side-label">THE FORMAT / 9:16</div><div className="sample-phone"><div className="sample-browser"><span/><span/><span/><div>github.com / your-next-find</div></div><div className="sample-readme"><FileCode2 size={36}/><h3>Your next<br/>open-source find.</h3><div className="sample-rule"/><p>A useful project.<br/>A story worth sharing.</p><div className="sample-code"><i/><i/><i/><i/></div><h4>What makes it useful?</h4><div className="sample-lines"><i/><i/><i/></div></div><div className="sample-caption">SMALL TOOLS.<br/><em>BIG POSSIBILITIES.</em></div><div className="sample-brand">DEVLOOT / OPEN SOURCE FINDS</div></div><div className="preview-tag">README → REEL <span>01:00</span></div></div>
      </section>}

      {view === 'studio' && p && <div className="workspace">
        <div className="project-heading"><div><div className="eyebrow">REPOSITORY FILM / {p.repository.owner}</div><h1>{p.title}<span className="draft-pill">{dirty ? 'UNSAVED' : 'DRAFT'}</span></h1><div className="repo-meta"><a href={p.repository.url} target="_blank" rel="noreferrer"><Github size={14}/>{p.repository.owner}/{p.repository.name}<ExternalLink size={12}/></a><span>{p.repository.stars.toLocaleString()} stars</span><span>{p.repository.license || 'License unverified'}</span><span>{p.repository.commit.slice(0, 7)}</span></div></div><button className="button outline" onClick={() => void saveClick()} disabled={locked || !dirty}><Save size={16}/> Save changes</button></div>
        <div className="project-strip"><span><Film size={15}/> 1080 × 1920</span><span>{words} words</span><span>≈ {Math.round(words / 2.6)}s spoken · 55s minimum</span><span className="strip-cost">{localSpeech ? 'LOCAL VOICE' : 'VOICE ESTIMATE'} <b>{localSpeech ? 'No API credits' : `$${estimatedCost.toFixed(3)}`}</b></span></div>
        <div className="workbench-body"><div className="workbench-controls">
        <section className="full-production">
          <div><h2>Make the complete video</h2><p>Scenes, quick-start guide, voiceover, synchronized subtitles{p.music && p.settings.music?.enabled !== false ? ', and background music' : ''} in one export.</p><small>{p.settings.provider !== 'manual' && p.scriptOrigin.startsWith('README excerpts') ? 'Writes the starter script with your selected model first. The writer may make an editorial pass and focused scene corrections; script provider charges may apply.' : 'Uses your current scenes.'} {voiceCurrent ? 'Current narration will be reused.' : localSpeech ? 'Local narration starts automatically and reuses completed scenes. No speech API credits.' : `ElevenLabs narration uses credits · estimated $${estimatedCost.toFixed(3)} for the current text.`}</small></div>
          <button className="button primary" disabled={locked || !voiceReady || !p.settings.voiceId || !health?.ffmpeg || !health?.browser} onClick={() => void start('full')}><Clapperboard size={18}/>{currentJob?.kind === 'full' ? 'Generating video…' : 'Generate full video'}<ArrowRight size={18}/></button>
        </section>
        {currentJob && <div className="job-progress" role="status"><LoaderCircle className="spin" size={20}/><div><strong>{currentJob.message}</strong><div className="progress-track"><i style={{ width: `${currentJob.progress}%` }}/></div></div><span className="mono">{currentJob.progress}%</span></div>}
        {latestExport && <section className="exports">
          <div><span className="eyebrow">LATEST EXPORT</span><h3>{latestExport.mode === 'draft' ? 'Silent draft' : 'Final video'} <span>{seconds(latestExport.duration)}</span></h3></div>
          <button className="button outline compact" onClick={() => setPreview(latestExport.video)}>Preview</button>
          <a className="button dark compact" href={media(latestExport.video)} download={`${exportName}.mp4`}><Download size={15}/> MP4</a>
          {latestExport.cover && <a href={media(latestExport.cover)} download={`${exportName}-cover.jpg`}>Cover image</a>}
          <a href={media(latestExport.srt)} download={`${exportName}.srt`}>Subtitles</a>
          {latestExport.openingPreview && <button className="text-button" onClick={() => setPreview(latestExport.openingPreview!)}>First 8 seconds</button>}
          <a href={media(latestExport.manifest)} download>Recipe</a>
        </section>}
        <div className="workbench-options">
          {p.exports.some(e => e.target === 'tiktok') && <button className="button outline" onClick={() => setView('tiktok')}><BarChart3 size={17}/>Upload & track on TikTok<ArrowRight size={15}/></button>}
          <button className="button outline" disabled={locked || !voiceCurrent || !health?.ffmpeg || !health?.browser} onClick={() => void start('tiktok')}><Film size={17}/>Render TikTok copy<span>No studio watermark</span></button>
          {p.exports.some(e => e.mode === 'final') && <button className="button outline" onClick={() => setView('instagram')}><ExternalLink size={17}/>Publish to Instagram<ArrowRight size={15}/></button>}
          <button className="button outline" onClick={() => setPanel('scenes')}><FileCode2 size={17}/>Scenes & settings<span>{p.scenes.length} scenes</span><ArrowRight size={15}/></button>
          <button className="button outline" onClick={() => setPanel('audio')}><Volume2 size={17}/>Voice & music<span>{p.music ? 'Track added' : 'Optional music'}</span><ArrowRight size={15}/></button>
          <button className="text-button" onClick={() => setPanel('advanced')}>Advanced production controls</button>
        </div>
        <QuickGuide project={p} disabled={locked} dirty={dirty} onGenerate={() => void start('guide')}/>
        <BlogArticle project={p} disabled={locked} dirty={dirty} canRender={!!(voiceReady && health?.ffmpeg && health?.browser)} onGenerate={() => void start('blog')} onGenerateBoth={() => void start('full-blog')}/>
        <SceneVisuals key={p.id} project={p} disabled={locked || dirty} onChange={updated => { setProject(updated); setDirty(false); setNotice('Visual saved. Render again to apply it; existing narration can be reused.'); }}/ >
        <div className="source-note"><FileCode2 size={16}/><p>{p.repository.warnings.join(' ')} <span>Snapshot: {new Date(p.repository.importedAt).toLocaleDateString()}.</span></p></div>
        </div>
          <section className="preview-panel"><div className="panel-title"><h2>Your video</h2><span className="mono small">9:16 / 30 FPS</span></div><div className="portrait-preview" style={{ '--accent': p.settings.accent } as React.CSSProperties}>
            {preview ? <video key={preview} controls playsInline src={media(preview)}/> : capture ? <><div className="framed-source" style={{ left: `${100 * videoFrame.x / videoFrame.width}%`, top: `${100 * videoFrame.y / videoFrame.height}%`, width: `${100 * videoFrame.contentWidth / videoFrame.width}%`, height: `${100 * videoFrame.contentHeight / videoFrame.height}%` }}><img className="capture-preview" src={media(capture)} alt={`README section: ${p.repository.sections.find(s => s.id === scene?.sectionId)?.title}`}/></div><img className="frame-overlay" src={videoFrameDataUrl} alt="" aria-hidden="true"/><div className="caption-preview">{scene?.narration.split(/\s+/).slice(0,4).join(' ')} <em>{scene?.narration.split(/\s+/)[4]}</em></div><div className="preview-brand">{p.settings.brand}</div></> : <div className="uncaptured"><FileCode2 size={40}/><strong>{p.repository.name}</strong><span>{p.repository.sections.find(s => s.id === scene?.sectionId)?.title}</span><p>Capture the README to<br/>see this scene here.</p><button className="button primary compact" disabled={locked} onClick={() => void start('capture')}>Capture scenes <ArrowRight size={15}/></button></div>}
          </div><div className="preview-description"><span className="status-dot"/>{preview ? 'Rendered video · exact export' : capture ? 'Scene framing · motion appears in the draft' : 'Ready to capture'}{preview && <button className="text-button" onClick={() => setPreview(null)}>Back to scene</button>}</div>
          </section>
        </div>



        {panel === 'scenes' && <Modal title="Scenes & settings" close={() => setPanel(null)}>          <section className="script-panel">
            <div className="panel-title"><h2>The story</h2><button className="button outline compact" disabled={locked} onClick={() => void refreshSources()}><RefreshCw size={14}/> Refresh sources</button><button className="button outline compact" disabled={locked || p.settings.provider === 'manual'} onClick={() => void start('script')}><Sparkles size={14}/> Generate script</button></div>
            <p className="muted origin">{p.scriptOrigin}</p>
            {health?.jev && <p className="muted">JEV assesses useful angles before the writer drafts the story. Assessment requests use OpenRouter credits.</p>}
            {p.assessment && <details><summary>Repository assessment · {p.assessment.angles.filter(a => a.verdict === 'supported').length} supported angles</summary><p className="muted">AI interpretation of the supplied sources, not a software test.</p><ul>{p.assessment.angles.map((a,i) => <li key={i}>{a.angle} <small>({a.verdict})</small></li>)}</ul></details>}
            <div className="scene-tabs" role="tablist" aria-label="Scenes">{p.scenes.map((s, i) => <button role="tab" aria-selected={selected === i} aria-controls="scene-editor" className={selected === i ? 'active' : ''} key={s.id} onClick={() => { setSelected(i); setPreview(null); }}><span>{String(i + 1).padStart(2, '0')}</span>{s.title}</button>)}</div>
            {scene && <div className="scene-editor" id="scene-editor" role="tabpanel">
              <div className="scene-heading"><label>SCENE {String(selected + 1).padStart(2,'0')}<input aria-label="Scene title" value={scene.title} disabled={locked} onChange={e => changeScene({ title: e.target.value })}/></label><div className="scene-tools"><button className="icon-button" aria-label="Move scene up" disabled={locked || selected === 0} onClick={() => { change(old => { const scenes = [...old.scenes]; [scenes[selected-1],scenes[selected]] = [scenes[selected],scenes[selected-1]]; return { ...old, scenes }; }); setSelected(selected-1); }}><ArrowUp size={16}/></button><button className="icon-button" aria-label="Move scene down" disabled={locked || selected === p.scenes.length - 1} onClick={() => { change(old => { const scenes = [...old.scenes]; [scenes[selected+1],scenes[selected]] = [scenes[selected],scenes[selected+1]]; return { ...old, scenes }; }); setSelected(selected+1); }}><ArrowDown size={16}/></button><button className="icon-button" aria-label="Delete scene" disabled={locked || p.scenes.length === 1} onClick={() => { change(old => ({ ...old, scenes: old.scenes.filter(s => s.id !== scene.id) })); setSelected(Math.max(0, selected-1)); }}><Trash2 size={16}/></button></div></div>
              <label className="field-label" htmlFor="narration">NARRATION <span>{scene.narration.trim().split(/\s+/).filter(Boolean).length} words</span></label><textarea id="narration" className="narration-input" value={scene.narration} disabled={locked} onChange={e => changeScene({ narration: e.target.value })} placeholder="Tell us why this project deserves a closer look…"/>
              <div className="visual-fields"><label>SHOW THIS SOURCE<select aria-label="Scene source" value={scene.sectionId} disabled={locked} onChange={e => changeScene({ sectionId: e.target.value, evidence: p.repository.sections.find(s => s.id === e.target.value)?.text.slice(0, 450) || '' })}>{p.repository.sections.map(s => <option key={s.id} value={s.id}>{s.kind && s.kind !== 'readme' ? `GitHub · ${s.title}` : s.title}</option>)}</select></label><label>CAMERA<select aria-label="Camera motion" value={scene.motion} disabled={locked} onChange={e => changeScene({ motion: e.target.value as Scene['motion'] })}><option value="scroll">Continuous scroll</option><option value="hold">Hold frame</option></select></label></div>
              <details className="evidence"><summary><Link size={14}/> Source evidence <ChevronDown size={14}/></summary><p>{scene.evidence || 'No evidence selected. Check this claim against the README.'}</p><small>GitHub facts checked {new Date(p.repository.metadata?.fetchedAt || p.repository.importedAt).toLocaleDateString()}. Counts are a snapshot.</small><a href={p.repository.sections.find(s => s.id === scene.sectionId)?.sourceUrl || `${p.repository.url}/blob/${p.repository.commit}/${p.repository.readmePath}`} target="_blank" rel="noreferrer">Open scene source <ExternalLink size={12}/></a></details>
            </div>}
            <button className="add-scene" disabled={locked || p.scenes.length >= 10} onClick={() => { change(old => ({ ...old, scenes: [...old.scenes, { id: crypto.randomUUID(), title: 'New scene', sectionId: old.repository.sections[0].id, narration: 'Explore the repository to learn more.', evidence: '', motion: 'scroll' }] })); setSelected(p.scenes.length); }}><Plus size={15}/> Add a scene</button>
            <details className="project-settings"><summary><Settings2 size={17}/> Voice & creative direction <ChevronDown size={15}/></summary><div className="settings-grid">
              <label>SCRIPT PROVIDER<select value={p.settings.provider} disabled={locked} onChange={e => change(old => ({ ...old, settings: { ...old.settings, provider: e.target.value as Project['settings']['provider'], model: e.target.value === 'ollama' ? health?.ollamaModel || health?.ollamaModels[0] || '' : e.target.value === 'openrouter' ? health?.openrouterModel || '' : '' } }))}><option value="manual">Write it myself · free</option><option value="ollama">Ollama · local</option><option value="openrouter">OpenRouter · paid</option></select></label>
              <label>LLM MODEL<input list="models" value={p.settings.model} disabled={locked || p.settings.provider === 'manual'} placeholder="Model ID" onChange={e => change(old => ({ ...old, settings: { ...old.settings, model: e.target.value } }))}/><datalist id="models">{health?.ollamaModels.map(m => <option key={m} value={m}/>)}</datalist></label>
              <SpeechSettings settings={p.settings} health={health} disabled={locked} change={settings => change(old => ({ ...old, settings }))}/>
              <label>BRANDING<input value={p.settings.brand} maxLength={50} disabled={locked} onChange={e => change(old => ({ ...old, settings: { ...old.settings, brand: e.target.value } }))}/></label><label>HIGHLIGHT COLOR<div className="color-field"><input type="color" aria-label="Caption highlight color" value={p.settings.accent} disabled={locked} onChange={e => change(old => ({ ...old, settings: { ...old.settings, accent: e.target.value } }))}/><span>{p.settings.accent}</span></div></label>
              <label>VIDEO TARGET<select value={p.settings.targetSeconds} disabled={locked} onChange={e => change(old => ({ ...old, settings: { ...old.settings, targetSeconds: Number(e.target.value) } }))}>{[55,60,75,90].map(n => <option key={n} value={n}>{n} seconds</option>)}</select></label>
              <label>OPENING TITLE<select value={p.settings.openingHeadline === false ? 'captions' : 'headline'} disabled={locked} onChange={e => change(old => ({ ...old, settings: { ...old.settings, openingHeadline: e.target.value === 'headline' } }))}><option value="captions">Captions only</option><option value="headline">Headline + captions</option></select></label>
            </div><p className="muted small">API keys stay on the server. Configure them in <code>.env</code> under Connections.</p></details>
          </section>
</Modal>}
        {panel === 'audio' && <Modal title="Voice & music" close={() => setPanel(null)}>          {!voiceReady && <p className="setup-hint"><button className="text-button" onClick={() => setView('connections')}>Check Connections</button> to prepare the selected narrator.</p>}
          <div className="settings-grid"><SpeechSettings settings={p.settings} health={health} disabled={locked} change={settings => change(old => ({ ...old, settings }))}/></div>
          {p.voice && <div className="voice-player"><span><Volume2 size={14}/> {voiceCurrent ? 'Current narration' : 'Previous narration · script or voice changed'}</span><audio controls src={media(p.voice.audio)}/></div>}
          <BackgroundMusic track={p.music} settings={p.settings.music} disabled={locked} upload={uploadMusic} remove={removeMusic} select={selectMusic} change={music => change(old => ({ ...old, settings: { ...old.settings, music } }))}/>
</Modal>}
        {panel === 'advanced' && <Modal title="Advanced production" close={() => setPanel(null)}>          <div className="advanced-production"><div className="production-actions"><button className="button outline" disabled={locked || !health?.ffmpeg || !health?.browser} onClick={() => void start('draft')}><Film size={17}/> Render silent draft <span>FREE</span></button><button className="button outline" disabled={locked || !voiceReady || !p.settings.voiceId || voiceCurrent} onClick={() => void start('voice')}><Mic2 size={17}/>{voiceCurrent ? 'Narration is up to date' : 'Generate voiceover'}<span>{voiceCurrent ? <Check size={15}/> : localSpeech ? 'LOCAL' : `~$${estimatedCost.toFixed(3)}`}</span></button><button className="button primary" disabled={locked || !voiceCurrent || !health?.ffmpeg || !health?.browser} onClick={() => void start('final')}><Clapperboard size={17}/> Render final video <ArrowRight size={17}/></button></div></div>
</Modal>}

      </div>}

      {view === 'library' && <section className="page-content"><div className="page-heading"><div><span className="eyebrow">YOUR COLLECTION</span><h1>Projects<span className="count">{list.length}</span></h1></div><button className="button primary" onClick={importClick}><Plus size={17}/> Import repository</button></div><div className="library-grid">{list.map(item => <button key={item.id} className="library-card" onClick={() => void openProject(item.id)}><div className="library-art"><FileCode2 size={36}/><span>{item.name}</span><ArrowRight size={22}/></div><h3>{item.title}</h3><p>{item.owner} / {item.name}</p><div><span>{item.exports} exports</span><span>{new Date(item.updatedAt).toLocaleDateString()}</span></div></button>)}</div>{!list.length && <div className="empty-state"><FolderOpen size={36}/><h2>A home for your next finds.</h2><p>Import a repository to start your first video.</p></div>}</section>}

      {view === 'queue' && <section className="page-content"><div className="page-heading"><div><span className="eyebrow">LOCAL PRODUCTION</span><h1>Render queue</h1></div><span className="chip">ONE WORKER / PERSISTENT JOBS</span></div><p className="muted">Jobs run one at a time. You can close this tab while the server keeps working.</p><div className="jobs-list">{jobs.map(j => <article className="job-row" key={j.id}><span className={`job-state ${j.status}`}>{j.status === 'running' ? <LoaderCircle className="spin" size={20}/> : j.status === 'done' ? <Check size={20}/> : <Film size={20}/>}</span><div><strong>{(j.kind === 'motion' ? motionCatalog.find(item => motionProjectId(item.id) === j.projectId)?.name : list.find(p => p.id === j.projectId)?.title) || 'Project'} <span className="job-kind">/ {j.kind}</span></strong><p>{j.message}</p></div><span className={`status-label ${j.status}`}>{j.status}</span><button className="icon-button" aria-label={j.kind === 'motion' ? 'Open motion reel' : 'Open job project'} onClick={() => {
        if (j.kind === 'motion') { setMotionSelection({ id: j.projectId.slice('motion:'.length), style: j.motionStyle ?? j.motionExport?.style ?? 'tiled' }); setView('motion'); }
        else void openProject(j.projectId);
      }}><ArrowRight size={18}/></button></article>)}</div>{!jobs.length && <div className="empty-state"><Film size={38}/><h2>The cutting room is quiet.</h2><p>Capture a project or render a draft to get things moving.</p></div>}</section>}

      {view === 'connections' && <section className="page-content connections"><div className="page-heading"><div><span className="eyebrow">YOUR MACHINE. YOUR TOOLS.</span><h1>Connections</h1></div><button className="button outline" onClick={() => void refreshHealth()}><RefreshCw size={15}/> Check again</button></div><p className="page-intro">Keep the production local. Bring a voice when you’re ready.</p><div className="connection-list">{[
        { name: 'Chromium + FFmpeg', tag: 'CAPTURE & RENDER', ok: health?.browser && health?.ffmpeg, text: 'Local browser captures and 1080p video exports.', help: 'npm run setup:browser  ·  Install FFmpeg and ffprobe on your PATH.' },
        { name: 'Ollama', tag: 'LOCAL SCRIPTWRITER', ok: health?.ollama, text: 'Turn README evidence into a script using a model on your machine.', help: 'Start Ollama, then choose an installed model in your project.' },
        { name: 'OpenRouter', tag: 'OPTIONAL SCRIPTWRITER', ok: health?.openrouter, text: 'Use your preferred hosted model for script generation.', help: 'Set OPENROUTER_API_KEY and OPENROUTER_MODEL in .env.' },
        { name: 'VoiceStudio · Puck', tag: 'DEFAULT LOCAL NARRATION', ok: health?.voicestudio?.installed, text: health?.voicestudio?.message || 'Local narration starts when needed.', help: 'Kokoro voice with local caption alignment. The managed backend stops after two idle minutes.' },
        { name: 'ElevenLabs', tag: 'OPTIONAL PAID NARRATION', ok: health?.elevenlabs, text: 'Natural narration with timing data for captions. Billed by ElevenLabs.', help: 'Set ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID in .env.' },
      ].map(c => <article className="connection" key={c.name}><div><span className="eyebrow">{c.tag}</span><h2>{c.name}</h2><p>{c.text}</p><small>{c.help}</small></div><span className={`connection-status ${c.ok ? 'ready' : ''}`}><span/>{c.ok ? 'Ready' : 'Not connected'}</span></article>)}</div><div className="setup-box"><h3>One local configuration file.</h3><p>Copy <code>.env.example</code> to <code>.env</code>, add your keys, then restart <code>npm run dev</code>. Keys are never sent to this browser or included in project exports.</p><p>Voice prices shown in the studio are estimates. Set <code>ELEVENLABS_USD_PER_1K</code> to your account’s rate.</p></div></section>}
      <footer className="main-footer"><span>DEVLOOT VIDEO STUDIO</span><span>Made from source. Made to share.</span><span>v0.1</span></footer>
    </main>
    {importOpen && <Modal title="Start with a good find." close={() => { if (!working) setImportOpen(false); }}><p className="muted">Paste a public GitHub repository. We’ll collect its README, source revision, and visual sections.</p><form onSubmit={e => void importRepo(e)}><label className="field-label" htmlFor="repository-url">REPOSITORY URL</label><div className="url-input"><Github size={20}/><input id="repository-url" type="url" required autoFocus value={url} onChange={e => setUrl(e.target.value)} placeholder="https://github.com/owner/repository" disabled={working}/></div>{error && <p className="form-error" role="alert">{error}</p>}<div className="import-note"><CheckCircle2 size={16}/> Importing and silent drafts use no paid AI services.</div><button className="button primary full" type="submit" disabled={working || !url}>{working ? <><LoaderCircle className="spin" size={17}/> Reading the repository…</> : <>Create video project <ArrowRight size={18}/></>}</button></form></Modal>}
  </div>;
}
