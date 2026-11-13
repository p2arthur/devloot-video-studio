import { useEffect, useId, useRef, useState } from 'react';
import { Music2, Trash2 } from 'lucide-react';
import type { MusicArtifact, MusicSettings } from '../shared/types';
import { type LibraryTrack } from '../shared/music-library';
import { defaultMusicSettings } from '../shared/music';

export function BackgroundMusic({ track, settings, disabled, upload, remove, select, change }: {
  track?: MusicArtifact; settings?: MusicSettings; disabled: boolean;
  upload: (file: File) => Promise<void>; remove: () => Promise<void>; select: (trackId: string) => Promise<void>; change: (settings: MusicSettings) => void;
}) {
  const id = useId();
  const audio = useRef<HTMLAudioElement>(null);
  const mix = settings || defaultMusicSettings;
  const [library, setLibrary] = useState<LibraryTrack[]>([]);
  useEffect(() => { let active = true; void fetch('/api/music-library').then(r => r.ok ? r.json() : []).then(tracks => { if (active) setLibrary(tracks); }).catch(() => {}); return () => { active = false; }; }, []);
  useEffect(() => { if (audio.current) audio.current.volume = 10 ** (mix.volumeDb / 20); }, [mix.volumeDb, track?.audio]);
  return <fieldset className="background-music" disabled={disabled}>
    <legend><Music2 size={16}/> Background music</legend>
    <p>JEV picks from upbeat electronic, funk, and bright guitar tracks to match the repo. Calmer tracks remain available for manual selection.</p>
    <label htmlFor={`${id}-selection`}>Soundtrack</label>
    <select id={`${id}-selection`} aria-label="Soundtrack selection" value={mix.selection === 'auto' ? 'auto' : track?.libraryId || 'custom'} onChange={e => void select(e.target.value)}>
      <option value="auto" disabled={!library.length}>Automatic · JEV chooses an upbeat track</option>
      {library.map(item => <option key={item.id} value={item.id}>{item.mood} · {item.title}</option>)}
      {!track?.libraryId && mix.selection !== 'auto' && <option value="custom" disabled>Uploaded / previous track</option>}
    </select>
    {mix.selection === 'auto' && <p className="music-note">Matches track descriptions to the repo and narration. Uses OpenRouter credits; unchanged selections are reused.</p>}
    {track?.decision && mix.selection === 'auto' && <p className="music-note">{track.decision.reason}</p>}
    <label className="music-upload" htmlFor={`${id}-file`}>{track ? 'Replace audio file' : 'Choose audio file'}
      <input id={`${id}-file`} type="file" accept=".mp3,.wav,.m4a,.ogg,.flac,audio/mpeg,audio/wav,audio/mp4,audio/ogg,audio/flac" onChange={e => {
        const file = e.target.files?.[0]; e.target.value = ''; if (file) void upload(file);
      }}/>
    </label>
    <span className="music-formats">MP3, WAV, M4A, OGG or FLAC · up to 30 MB</span>
    {track && <>
      <div className="music-track"><strong title={track.name}>{track.name}</strong><button type="button" className="icon-button" aria-label="Use automatic background music" title="Let JEV choose" onClick={() => void remove()}><Trash2 size={16}/></button></div>
      {track.sourceUrl && <p className="music-note">Music by {track.artist} · <a href={track.sourceUrl} target="_blank" rel="noreferrer">Pixabay source</a> · <a href={track.licenseUrl} target="_blank" rel="noreferrer">License</a>{track.contentIdRegistered ? ' · Content ID registered' : ''}</p>}
      <label className="music-check"><input type="checkbox" checked={mix.enabled} onChange={e => change({ ...mix, enabled: e.target.checked })}/> Include music in final video</label>
      <label className="music-level" htmlFor={`${id}-volume`}>Music level <output>{mix.volumeDb} dB</output></label>
      <input id={`${id}-volume`} aria-label="Background music level" type="range" min={-36} max={-6} step={1} value={mix.volumeDb} disabled={disabled || !mix.enabled} onChange={e => change({ ...mix, volumeDb: Number(e.target.value) })}/>
      <div className="music-range-labels"><span>Quieter</span><span>More present</span></div>
      <label className="music-check"><input type="checkbox" checked={mix.ducking} disabled={disabled || !mix.enabled} onChange={e => change({ ...mix, ducking: e.target.checked })}/> Lower music while the narrator speaks</label>
      <span className="music-formats">Track preview · render the final video to hear it with narration.</span>
      <audio ref={audio} controls preload="metadata" aria-label="Background music track preview" src={`/artifacts/${track.audio.split('/').map(encodeURIComponent).join('/')}`}/>
      <p className="music-note">Fades in and out automatically. Short tracks repeat to fit the video.</p>
    </>}
  </fieldset>;
}
