import { AbsoluteFill, Img, interpolate, Loop, OffthreadVideo, Sequence, useCurrentFrame } from 'remotion';
import type { Caption } from '../shared/types';
import '@fontsource/ibm-plex-sans/700.css';

export type DemoFirstShot = {
  from: number; to: number; src: string; kind: 'video' | 'image';
  layout?: 'cover' | 'light-stage' | 'screen' | 'document';
  sourceFrames?: number; offset?: number; position?: string;
  zoom?: number; pan?: [number, number]; label?: string;
};
export type DemoFirstProps = { name: string; repo: string; shots: DemoFirstShot[]; captions: Caption[] };

function SourceShot({ shot }: { shot: DemoFirstShot }) {
  const frame = useCurrentFrame();
  const progress = frame / Math.max(1, shot.to - shot.from - 1);
  const zoom = (shot.zoom ?? 1) + (shot.kind === 'image' ? progress * .035 : 0);
  const pan = shot.pan ? interpolate(progress, [0, 1], shot.pan) : 0;
  const stage = shot.layout === 'light-stage';
  const screen = shot.layout === 'screen';
  const document = shot.layout === 'document';
  const mediaStyle = document
    ? { width: '100%', display: 'block' as const, transform: `translateY(-${pan}px)` }
    : { width: '100%', height: '100%', objectFit: 'cover' as const, objectPosition: shot.position ?? '50% 50%', transform: `scale(${zoom}) translateX(${pan}px)` };
  const picture = shot.kind === 'video'
    ? <Loop durationInFrames={Math.max(1, (shot.sourceFrames ?? 1350) - (shot.offset ?? 0))} layout="none"><OffthreadVideo src={shot.src} muted trimBefore={shot.offset ?? 0} style={mediaStyle}/></Loop>
    : <Img src={shot.src} style={mediaStyle}/>;
  return <AbsoluteFill style={{ background: stage ? '#fff' : screen ? '#121318' : '#f5f0e7', overflow: 'hidden' }}>
    {stage || screen ? <div style={{ position: 'absolute', left: stage ? -260 : -100, top: stage ? 100 : 330, width: stage ? 1600 : 1280, height: stage ? 1040 : 800, overflow: 'hidden', maskImage: stage ? 'linear-gradient(to bottom, #000 0%, #000 84%, transparent 100%)' : undefined }}>{picture}</div> : picture}
    {shot.label && <div style={{ position: 'absolute', left: 60, top: 184, maxWidth: 810, padding: '10px 15px', borderRadius: 8, color: '#fff', background: '#101112ed', font: '600 25px/1.2 Arial,sans-serif' }}>{shot.label}</div>}
  </AbsoluteFill>;
}

/** Short stable phrases, with an opaque backing independent of the source color. */
export function DemoFirstCaptions({ captions }: { captions: Caption[] }) {
  const time = (useCurrentFrame() + .5) / 30;
  const cue = captions.find(c => c.start <= time && time < c.end);
  if (!cue) return null;
  const words = cue.words ?? [];
  const active = words.findIndex((w, i) => w.start <= time && time < Math.max(w.end, words[i+1]?.start ?? w.end));
  return <div style={{ position: 'absolute', left: 58, right: 142, top: 1300, minHeight: 220, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
    <div style={{ padding: '18px 25px 23px', maxWidth: '100%', borderRadius: 14, background: '#090a0bf5', color: '#fff', font: '700 88px/1.12 "IBM Plex Sans",Arial,sans-serif', textWrap: 'balance', boxShadow: '0 4px 14px #0004' }}>
      {words.length ? words.map((w,i) => <span key={i}><span style={{ color: i === active ? '#ffe35b' : '#fff' }}>{w.text}</span>{i < words.length-1 ? ' ' : ''}</span>) : cue.text}
    </div>
  </div>;
}

export function DemoFirstReel({ shots, captions }: DemoFirstProps) {
  return <AbsoluteFill>
    {shots.map((shot,i) => <Sequence key={i} from={shot.from} durationInFrames={shot.to-shot.from}><SourceShot shot={shot}/></Sequence>)}
    <div style={{ position: 'absolute', top: 108, left: 60, padding: '9px 14px', borderRadius: 8, background: '#090a0bdf', color: '#fff', font: '700 27px/1.2 Arial,sans-serif' }}>@github_trends</div>
    <DemoFirstCaptions captions={captions}/>
  </AbsoluteFill>;
}
