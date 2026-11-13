import { useEffect, useState, type CSSProperties } from 'react';
import { ArrowUpRight, Clapperboard, Download, Film, Github, LoaderCircle } from 'lucide-react';
import { motionCatalog } from '../shared/motion-catalog';
import { defaultMotionStyle, motionLimits, motionProjectId, motionRaw, motionSource, motionStyles, motionWords, withMotionFollowCta, type MotionCandidate, type MotionRequest, type MotionStyle } from '../shared/motion';
import type { Job } from '../shared/types';
import './motion-reels.css';

const artifactUrl = (file: string) => `/artifacts/${file.split('/').map(encodeURIComponent).join('/')}`;
const durationLabel = (seconds: number) => `${Math.floor(Math.round(seconds) / 60)}:${String(Math.round(seconds) % 60).padStart(2, '0')}`;
const reelStyles = {
  tiled: { name: 'Tiled', description: 'Animated demo frames and chapter titles' },
  'full-bleed': { name: 'Full Bleed', description: 'Edge-to-edge demo with text on top' },
  'scroll-and-demo': { name: 'Scroll + Demo', description: 'Scroll the README, then show the demo' },
  'paper-cut': { name: 'Paper Cut', description: 'Editorial type, layered demos, and prompt strips' },
  'pixel-cut': { name: 'Pixel Cut', description: 'Large demo shots, pixel transitions, and the DevLoot map' },
};

function preferredStyle(): MotionStyle {
  try {
    if (localStorage.getItem('devloot-motion-default-style') !== defaultMotionStyle) {
      localStorage.setItem('devloot-motion-default-style', defaultMotionStyle);
      localStorage.setItem('devloot-motion-style', defaultMotionStyle);
      return defaultMotionStyle;
    }
    const saved = localStorage.getItem('devloot-motion-style');
    return motionStyles.find(style => style === saved) ?? defaultMotionStyle;
  } catch { return defaultMotionStyle; }
}

function loadNarration(candidate: MotionCandidate): string[] {
  try {
    const draft: unknown = JSON.parse(localStorage.getItem(`devloot-motion:${candidate.id}`) || 'null');
    if (Array.isArray(draft) && draft.length === candidate.beats.length && draft.every(line => typeof line === 'string')) return withMotionFollowCta(draft, candidate.ctaPosition);
  } catch { /* the bundled script is available if browser storage is unavailable */ }
  return candidate.beats.map(beat => beat.narration);
}

export function MotionReels({ initialId, initialStyle, voiceReady, onOpenScroll }: { initialId?: string; initialStyle?: MotionStyle; voiceReady: boolean; onOpenScroll: () => void }) {
  const [candidate, setCandidate] = useState(() => motionCatalog.find(item => item.id === initialId) ?? motionCatalog[0]);
  const [style, setStyle] = useState(() => initialStyle ?? preferredStyle());
  const [jobs, setJobs] = useState<Job[]>([]);
  const [pollError, setPollError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    let timer: number;
    async function poll() {
      try {
        const response = await fetch('/api/motion/jobs', { signal: controller.signal });
        if (!response.ok) throw new Error('Could not load motion reel jobs.');
        const next: Job[] = await response.json();
        if (!controller.signal.aborted) { setJobs(next); setPollError(''); }
      } catch {
        if (!controller.signal.aborted) setPollError('Could not load motion reel jobs. Reconnecting…');
      } finally {
        if (!controller.signal.aborted) timer = window.setTimeout(() => void poll(), 1800);
      }
    }
    void poll();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, []);

  function selectStyle(next: MotionStyle) {
    setStyle(next);
    try { localStorage.setItem('devloot-motion-style', next); } catch { /* selection still works without browser storage */ }
  }

  return <section className="page-content motion-page">
    <div className="motion-heading">
      <div><span className="eyebrow">DEVLOOT / SHORT FORMAT</span><h1>Motion Reels<span>.</span></h1><p>Cut from a GitHub find to the thing it actually makes.</p></div>
      <div className="motion-spec"><Film size={17}/><span>1080 × 1920</span><span>30 FPS</span><span>9:16</span></div>
    </div>
    <section className="motion-scout" aria-labelledby="motion-styles-title">
      <div className="motion-section-heading"><h2 id="motion-styles-title">Reel style</h2></div>
      <div className="motion-picks motion-styles" role="group" aria-labelledby="motion-styles-title">
        <button type="button" onClick={onOpenScroll}><span><strong>Scroll</strong><small>Repository walkthrough in Workbench</small></span><ArrowUpRight size={17} aria-hidden="true"/></button>
        {motionStyles.map(id => <button key={id} type="button" aria-pressed={style === id} onClick={() => selectStyle(id)}>
          <span><strong>{reelStyles[id].name}</strong><small>{reelStyles[id].description}</small></span>
        </button>)}
      </div>
    </section>
    <section className="motion-scout" aria-labelledby="motion-scout-title">
      <div className="motion-section-heading"><h2 id="motion-scout-title">Repository shortlist</h2><span>{motionCatalog.length} PICKS WITH REPO VISUALS</span></div>
      <div className="motion-picks" role="group" aria-label="Choose a repository">
        {motionCatalog.map((item, index) => <button key={item.id} type="button" aria-pressed={candidate.id === item.id} onClick={() => setCandidate(item)}>
          <span className="motion-pick-number">0{index + 1}</span>
          <span><strong>{item.name}</strong><small>{item.category}</small></span>
          <ArrowUpRight size={17} aria-hidden="true"/>
        </button>)}
      </div>
    </section>
    {pollError && <p className="motion-error" role="status">{pollError}</p>}
    <ReelEditor key={candidate.id} candidate={candidate} style={style} voiceReady={voiceReady}
      jobs={jobs.filter(job => job.projectId === motionProjectId(candidate.id))}
      onQueued={job => setJobs(current => current.some(existing => existing.id === job.id) ? current : [job, ...current])}/>
  </section>;
}

function ReelEditor({ candidate, style, jobs, voiceReady, onQueued }: { candidate: MotionCandidate; style: MotionStyle; jobs: Job[]; voiceReady: boolean; onQueued: (job: Job) => void }) {
  const [narration, setNarration] = useState(() => loadNarration(candidate));
  const [mode, setMode] = useState<'narrated' | 'draft' | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const renderNarration = withMotionFollowCta(narration, candidate.ctaPosition);
  const words = motionWords(renderNarration);
  const narrated = voiceReady && (mode ?? 'narrated') === 'narrated';
  const closingTooLong = (renderNarration.at(-1)?.length ?? 0) > motionLimits.beatCharacters;
  const valid = words >= motionLimits.minWords && words <= motionLimits.maxWords && narration.every(line => motionWords([line]) >= 4) && renderNarration.every(line => line.length <= motionLimits.beatCharacters);
  const active = jobs.find(item => item.status === 'queued' || item.status === 'running');
  const lastAttempt = jobs.find(item => (item.motionStyle ?? item.motionExport?.style ?? 'tiled') === style);
  const result = jobs.find(item => item.status === 'done' && item.motionExport && (item.motionExport.style ?? 'tiled') === style)?.motionExport;
  const currentExport = result?.narrated === narrated && result?.narration.every((line, index) => line === renderNarration[index].trim());
  const sourcePoster = candidate.poster && motionRaw(candidate, { path: candidate.poster });
  const clipCount = candidate.assets.filter(asset => /\.(mp4|webm|gif)$/i.test(asset.path)).length;

  function edit(next: string[]) {
    setNarration(next);
    try { localStorage.setItem(`devloot-motion:${candidate.id}`, JSON.stringify(next)); } catch { /* editing still works without local storage */ }
  }

  async function render() {
    setWorking(true); setError('');
    try {
      const request: MotionRequest = { narration: renderNarration, narrated, style };
      const response = await fetch(`/api/motion/${candidate.id}/render`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not queue the reel.');
      onQueued(data);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not queue the reel.');
    } finally { setWorking(false); }
  }

  return <div className="motion-edit-grid" style={{ '--reel-accent': candidate.color } as CSSProperties}>
    <div className="motion-repo">
      <span className="eyebrow"><span className="tiny-square"/> {candidate.category}</span>
      <h2>{candidate.name}</h2><p>{candidate.pitch}</p>
      <div className="motion-repo-links">
        <a href={`https://github.com/${candidate.repo}`} target="_blank" rel="noreferrer"><Github size={15}/> {candidate.repo}</a>
        <a href={motionSource(candidate, candidate.license)} target="_blank" rel="noreferrer">Source terms <ArrowUpRight size={14}/></a>
      </div>
    </div>
    <section className="motion-monitor" aria-label="Preview and export">
      <div className="motion-monitor-top"><span><i/> {reelStyles[style].name.toUpperCase()} PREVIEW</span><span>{result ? durationLabel(result.duration) : 'PORTRAIT'}</span></div>
      {result ? <video key={result.video} controls playsInline preload="metadata" poster={artifactUrl(result.cover)} src={artifactUrl(result.video)} aria-label="Rendered motion reel"/> :
        <div className={`motion-placeholder${style === 'paper-cut' ? ' motion-placeholder-paper' : style !== 'tiled' ? ' motion-placeholder-bleed' : ''}`}>
          <div>devloot<span>.</span></div>
          <strong>{candidate.beats[0].headline}</strong>
          {sourcePoster && <img src={sourcePoster} alt={`${candidate.name} repository artwork`}/>}
          <small>{sourcePoster ? 'SOURCE STILL' : 'REPO SOURCE'} / {candidate.name}</small>
        </div>}
      <div className="motion-export">
        <label htmlFor="motion-mode">Export audio</label>
        <select id="motion-mode" value={narrated ? 'narrated' : 'draft'} onChange={event => setMode(event.target.value === 'narrated' ? 'narrated' : 'draft')} disabled={working || !!active}>
          <option value="narrated" disabled={!voiceReady}>Local narration · Puck</option><option value="draft">Silent draft</option>
        </select>
        {!voiceReady && <small>VoiceStudio must be installed for narrated reels.</small>}
        <button type="button" className="button primary" disabled={working || !!active || !valid} onClick={() => void render()}>
          {working || active ? <LoaderCircle className="spin" size={17}/> : <Clapperboard size={17}/>} {active ? 'Render in progress' : working ? 'Queuing…' : 'Render reel'}
        </button>
        {!valid && <small>{closingTooLong ? 'Shorten the closing beat to leave room for the follow invitation.' : `Use ${motionLimits.minWords}–${motionLimits.maxWords} words total and at least four words per beat.`}</small>}
        {active && <div className="motion-job" role="status"><span>{active.message}</span><progress max={100} value={active.progress} aria-label="Render progress"/></div>}
        {(error || lastAttempt?.status === 'failed' || lastAttempt?.status === 'interrupted') && <p className="motion-error" role="alert">{error || lastAttempt?.message}</p>}
        {result && <div className="motion-downloads">
          <a className="button outline compact" href={artifactUrl(result.video)} download={`${candidate.id}-${style}.mp4`}><Download size={15}/> MP4</a>
          <a href={artifactUrl(result.cover)} download={`${candidate.id}-${style}-cover.jpg`}>Cover</a>
          <a href={artifactUrl(result.subtitles)} download={`${candidate.id}-${style}.srt`}>SRT</a>
          <a href={artifactUrl(result.manifest)} download={`${candidate.id}-${style}-sources.json`}>Sources</a>
          <small>{result.narrated ? 'Narrated reel' : 'Silent draft'}{currentExport ? '' : ' · from the last render'}</small>
        </div>}
      </div>
    </section>
    <div className="motion-script">
      <div className="motion-section-heading motion-script-heading"><h3>Script &amp; shots</h3><span>{words} WORDS · {clipCount} {clipCount === 1 ? 'CLIP' : 'CLIPS'} · {candidate.assets.length - clipCount} STILLS</span></div>
      <ol className="motion-beats">
        {candidate.beats.map((beat, index) => <li key={beat.label}>
          <span className="motion-beat-number" aria-hidden="true">0{index + 1}</span>
          <div className="motion-beat-text">
            <label htmlFor={`motion-beat-${index}`}><span>{beat.label}</span> {beat.headline}</label>
            <textarea id={`motion-beat-${index}`} rows={2} maxLength={motionLimits.beatCharacters} value={narration[index]}
              onChange={event => edit(narration.map((line, position) => position === index ? event.target.value : line))}/>
            <a className="motion-evidence" href={motionSource(candidate, beat.source)} target="_blank" rel="noreferrer"><ArrowUpRight size={14}/>{beat.evidence}</a>
          </div>
        </li>)}
      </ol>
      <div className="motion-script-footer"><small>Exports include the follow invitation. Script edits stay in this browser.</small><button type="button" className="text-button" onClick={() => edit(candidate.beats.map(beat => beat.narration))}>Restore starter script</button></div>
    </div>
  </div>;
}
