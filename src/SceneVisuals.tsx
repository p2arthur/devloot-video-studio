import { useState } from 'react';
import type { Project } from '../shared/types';

export function SceneVisuals({ project, disabled, onChange }: { project: Project; disabled: boolean; onChange: (p: Project) => void }) {
  const [sceneId,setSceneId] = useState(project.scenes[0]?.id || '');
  const [sourceNote,setSourceNote] = useState('');
  const [working,setWorking] = useState(false),[error,setError] = useState('');
  const selected = project.scenes.some(s => s.id === sceneId) ? sceneId : project.scenes[0]?.id;
  const visual = project.visuals?.[selected];
  async function change(file?: File) {
    setWorking(true); setError('');
    try {
      if (file && (!file.size || file.size > 80 * 1024 * 1024)) throw new Error('Choose a file up to 80 MB.');
      const query = new URLSearchParams({ revision:String(project.revision), ...(file ? { name:file.name,sourceNote } : {}) });
      const result = await fetch(`/api/projects/${project.id}/visuals/${selected}?${query}`, { method:file ? 'PUT' : 'DELETE', ...(file ? { headers:{ 'Content-Type':'application/octet-stream' },body:file } : {}) });
      const data = await result.json(); if (!result.ok) throw new Error(data.error); onChange(data);
    } catch(e) { setError((e as Error).message); } finally { setWorking(false); }
  }
  return <details className="scene-visuals"><summary>Demo clips & opening direction</summary>
    {project.creativeBrief && <div className="scene-brief"><strong>{project.creativeBrief.hooks[project.creativeBrief.selectedHook].headline}</strong><p>Opening: {project.creativeBrief.hooks[project.creativeBrief.selectedHook].line}</p><p>{project.creativeBrief.proof}</p><small>The headline appears for the first three seconds. Generate the script after changing its opening in Sprint 1.</small></div>}
    <p>Replace a scene's scrolling source with your own recording or a sourced image. Audio stays with the narrator. Short clips hold their final frame; the whole image is preserved inside the portrait frame.</p>
    {error && <p className="alert error" role="alert">{error}</p>}
    <fieldset disabled={disabled || working}><label>Scene<select value={selected} onChange={e => setSceneId(e.target.value)}>{project.scenes.map((s,i) => <option key={s.id} value={s.id}>{i+1}. {s.title}</option>)}</select></label><label>Source and usage note<input maxLength={500} minLength={10} value={sourceNote} onChange={e => setSourceNote(e.target.value)} placeholder="Own recording of official demo with synthetic data…"/></label><label>Image or video (80 MB maximum)<input type="file" accept=".mp4,.mov,.webm,.png,.jpg,.jpeg" disabled={sourceNote.trim().length < 10} onChange={e => { const file=e.target.files?.[0]; if(file) void change(file); e.target.value=''; }}/></label>{working && <p role="status">Preparing the scene visual…</p>}{visual && <><video controls playsInline src={'/artifacts/'+visual.file.split('/').map(encodeURIComponent).join('/')}/><p>{visual.name} · {visual.duration.toFixed(1)}s · {visual.sourceNote}</p><button className="button outline compact" onClick={() => void change()}>Use README view again</button></>}<small>Save scene edits before uploading. Regenerating a script creates new scenes and clears their visual assignments; original files remain on disk.</small></fieldset>
  </details>;
}
