import type { ReactNode } from 'react';
import { AbsoluteFill, Audio, Easing, Img, Sequence, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { followBanner } from '../shared/script';
import type { Caption } from '../shared/types';
import type { ReelBeat, ReelProps } from './composition';
import { DevlootBird } from './devloot-bird';
import { Demo, type ReelMedia } from './footage';

const paper = '#f4eee2';
const sheet = '#fffbf2';
const ink = '#252018';
const rust = '#a7472f';
const rule = '#cdbca5';
const sans = 'IBM Plex Sans, sans-serif';
const serif = 'Georgia, Times New Roman, serif';
const mono = 'IBM Plex Mono, monospace';
const settle = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(.22, 1, .36, 1) } as const;

function Paper({ children }: { children: ReactNode }) {
  return <AbsoluteFill style={{ overflow: 'hidden', color: ink, backgroundColor: paper, backgroundImage: 'radial-gradient(#6e543323 1px, transparent 1px)', backgroundSize: '13px 13px', fontFamily: sans }}>
    <div style={{ position: 'absolute', top: 143, bottom: 203, left: 54, borderLeft: '1px solid #cdbca584' }}/>
    {children}
  </AbsoluteFill>;
}

function Wordmark() {
  return <span style={{ font: `600 39px ${sans}`, letterSpacing: -2 }}>devloot<span style={{ color: rust }}>.</span></span>;
}

function Headline({ title, emphasis, immediate }: { title: string; emphasis?: string; immediate: boolean }) {
  const frame = useCurrentFrame();
  const first = emphasis ? title.toLowerCase().indexOf(emphasis.toLowerCase()) : -1;
  const last = first + (emphasis?.length ?? 0);
  const progress = immediate ? 1 : interpolate(frame, [0, 14], [0, 1], settle);
  const accent = immediate ? 1 : interpolate(frame, [4, 18], [0, 1], settle);
  return <div style={{ position: 'absolute', left: 86, right: 112, top: 298, font: `600 ${title.length > 34 ? 92 : 109}px/.94 ${sans}`, letterSpacing: -4.5, translate: `0 ${32 * (1 - progress)}px`, clipPath: `inset(0 0 ${100 * (1 - progress)}% 0)`, textWrap: 'balance' }}>
    {first < 0 ? title : <>{title.slice(0, first)}<span style={{ fontFamily: serif, fontStyle: 'italic', fontWeight: 400, color: rust, opacity: accent }}>{title.slice(first, last)}</span>{title.slice(last)}</>}
  </div>;
}

function Window({ media, width, height, preview = false }: { media: ReelMedia; width: number; height: number; preview?: boolean }) {
  return <div style={{ width, background: sheet, border: '1px solid #756956', borderRadius: 13, overflow: 'hidden', boxShadow: preview ? '0 11px 21px #39251733' : '0 22px 45px #39251739, 0 4px 9px #39251735' }}>
    <div style={{ height: preview ? 36 : 48, background: '#242019', color: '#f8eddb', display: 'flex', alignItems: 'center', gap: 12, padding: '0 16px', font: `${preview ? 15 : 21}px ${mono}` }}>
      <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#db825d' }}/><span style={{ width: 8, height: 8, borderRadius: '50%', background: '#f8eddb70' }}/><span>{media.label}</span>
    </div>
    <div style={{ width: '100%', height, overflow: 'hidden', background: '#eee4d2' }}>
      {preview ? <Img src={media.poster ?? media.src} style={{ display: 'block', width: '100%', height: '100%', objectFit: 'contain' }}/> : <Demo media={media}/>}
    </div>
  </div>;
}

function MountedShot({ media, secondary, position, top, closeup, immediate }: { media: ReelMedia; secondary?: ReelMedia; position: number; top: number; closeup: boolean; immediate: boolean }) {
  const frame = useCurrentFrame();
  const front = immediate ? 1 : interpolate(frame, [0, 17], [0, 1], settle);
  const back = interpolate(frame, [2, 21], [0, 1], settle);
  const left = position % 2 === 0;
  const width = secondary ? 843 : 924;
  const height = Math.min(624, Math.max(420, width / media.aspectRatio));
  return <>
    {secondary && <div style={{ position: 'absolute', top: top - 133, left: left ? 409 : 67, rotate: `${left ? 7 : -7}deg`, translate: `0 ${42 * (1 - back)}px`, scale: .89 + .11 * back, transformOrigin: 'top center' }}>
      <Window media={secondary} width={567} height={300} preview/>
    </div>}
    <div style={{ position: 'absolute', top, left: secondary ? (left ? 70 : 155) : 73, translate: `${(left ? -1 : 1) * (1 - front) * 61}px ${36 * (1 - front)}px`, rotate: `${(left ? -1 : 1) * (1 - front) * 3}deg`, scale: .935 + .065 * front, transformOrigin: 'center', clipPath: front < 1 ? `inset(0 0 ${25 * (1 - front)}% 0 round 12px)` : undefined }}>
      <Window media={media} width={width} height={height}/>
      {closeup && <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: 'absolute', top: 48, left: 0, opacity: front }} aria-hidden="true">
        <path d={`M${width * .55} ${height * .18}h70v34m-70-34v34m-52 ${height * .60}h-70v-34m70 34v-34`} fill="none" stroke="#b2492a" strokeWidth="4"/>
      </svg>}
    </div>
  </>;
}

function PromptStrip({ text }: { text: string }) {
  const frame = useCurrentFrame();
  const entry = interpolate(frame, [13, 25], [0, 1], settle);
  const count = Math.max(0, Math.min(text.length, Math.floor((frame - 24) * 1.35)));
  return <div style={{ position: 'absolute', top: 1243, left: 102, right: 120, color: '#f8efe3', background: '#242019', borderRadius: 12, padding: '15px 24px 20px', boxShadow: '0 13px 29px #442a193d', clipPath: `inset(0 ${100 * (1 - entry)}% 0 0)`, transform: `translateY(${20 * (1 - entry)}px)` }}>
    <div style={{ color: '#f7b29a', font: `20px ${mono}`, letterSpacing: 2, marginBottom: 10 }}>EXAMPLE PROMPT</div>
    <div style={{ font: `33px ${mono}`, whiteSpace: 'nowrap' }}><span style={{ color: '#ee9775' }}>›</span> {text.slice(0, count)}{count < text.length && <span style={{ color: '#ee9775' }}>▍</span>}</div>
  </div>;
}

function ReferenceBoard({ media, notes }: { media: ReelMedia; notes: string[] }) {
  const frame = useCurrentFrame();
  const print = interpolate(frame, [2, 21], [0, 1], settle);
  return <>
    <div style={{ position: 'absolute', top: 605, left: 124, right: 129, padding: '23px 23px 31px', background: sheet, border: `1px solid ${rule}`, boxShadow: '0 22px 40px #39251736', rotate: `${-4 * print}deg`, translate: `0 ${59 * (1 - print)}px`, scale: .93 + .07 * print }}>
      <Img src={media.poster ?? media.src} style={{ display: 'block', width: '100%', height: 454, objectFit: 'contain', background: '#eee4d2' }}/>
      <div style={{ color: '#684b3c', font: `20px ${mono}`, marginTop: 21 }}>PUBLISHED DEMO STILL / {media.label}</div>
    </div>
    <div style={{ position: 'absolute', top: 1236, left: 113, right: 136, display: 'flex', gap: 14 }}>
      {notes.map((note, i) => {
        const progress = interpolate(frame, [18 + i * 5, 31 + i * 5], [0, 1], settle);
        return <div key={note} style={{ flex: 1, color: ink, background: sheet, border: `1px solid ${rule}`, padding: '18px 16px', font: `26px ${mono}`, clipPath: `inset(0 0 ${100 * (1 - progress)}% 0)` }}><span style={{ color: rust }}>0{i + 1}</span> {note}</div>;
      })}
    </div>
  </>;
}

function PaperScene({ beat, index, repo }: { beat: ReelBeat; index: number; repo: string }) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const hasDeck = beat.media.length > 1;
  const top = hasDeck ? 702 : index === 1 ? 655 : 590;
  const entry = interpolate(frame, [16, 31], [0, 1], settle);
  const notes = beat.editorial?.notes;
  const opening = index === 0;
  return <AbsoluteFill>
    <div style={{ position: 'absolute', top: 246, left: 86, color: rust, font: `23px ${mono}`, textTransform: 'uppercase', letterSpacing: 3.3 }}>0{index + 1} / {beat.label}</div>
    <Headline title={beat.headline} emphasis={beat.editorial?.emphasis} immediate={opening}/>
    {index === 1 && <div style={{ position: 'absolute', top: 548, left: 104, right: 148, background: '#27221b', color: '#f8eddb', borderRadius: 10, padding: '22px 23px', font: `26px ${mono}`, translate: `${40 * (1 - entry)}px 0` }}>{repo}</div>}
    {notes && beat.media[0] ? <ReferenceBoard media={beat.media[0]} notes={notes}/> : beat.media.map((media, position) => {
      const start = Math.floor(position * durationInFrames / beat.media.length);
      const end = Math.floor((position + 1) * durationInFrames / beat.media.length);
      const secondary = hasDeck ? beat.media[(position + 1) % beat.media.length] : undefined;
      return <Sequence key={`${media.src}:${position}`} from={start} durationInFrames={end - start} layout="none">
        <MountedShot media={media} secondary={secondary} position={position} top={top} closeup={index === 1} immediate={opening && position === 0}/>
      </Sequence>;
    })}
    {beat.editorial?.prompt ? <PromptStrip text={beat.editorial.prompt}/> : !notes &&
      <div style={{ position: 'absolute', top: 1330, left: 92, right: 115, display: 'flex', alignItems: 'start', opacity: entry }}>
        <span style={{ background: sheet, color: rust, border: `2px solid ${rule}`, padding: '12px 19px', rotate: '-2deg', font: `23px/1.25 ${mono}`, boxShadow: '0 7px 13px #3925171e' }}>{beat.editorial?.stamp ?? beat.evidence}</span>
      </div>}
    {opening && <DevlootBird pose="laptop" size={188} top={1045} right={91} delay={9} exitAt={90}/>}
    {beat.label === 'Gallery' && <DevlootBird pose="spotted" size={181} top={1190} right={94} delay={21} exitAt={76}/>}
  </AbsoluteFill>;
}

function PaperCaptions({ cues }: { cues: Caption[] }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const time = (frame + .5) / fps;
  const cue = cues.find(c => c.start <= time && time < c.end);
  if (!cue) return null;
  const words = cue.words ?? [];
  const emphasized = words.reduce((last, word, index) => /^[A-Za-z0-9]{4}/.test(word.text) ? index : last, -1);
  return <div style={{ position: 'absolute', left: 100, right: 137, top: 1460, minHeight: 153, display: 'grid', placeItems: 'center', textAlign: 'center', font: `600 ${cue.text.length > 34 ? 62 : 72}px/.99 ${sans}`, letterSpacing: -2, textWrap: 'balance', overflowWrap: 'anywhere' }}>
    <div>{words.length ? words.map((word, i) => <span key={i} style={{ opacity: time < word.start ? .42 : 1, color: i === emphasized ? rust : ink, font: i === emphasized ? `italic 400 1em ${serif}` : undefined }}>{word.text}{i === words.length - 1 ? '' : ' '}</span>) : cue.text}</div>
  </div>;
}

function FollowCard() {
  const frame = useCurrentFrame();
  const progress = interpolate(frame, [0, 15], [0, 1], settle);
  return <Paper>
    <div style={{ position: 'absolute', left: 86, top: 156 }}><Wordmark/></div>
    <div style={{ position: 'absolute', left: 82, right: 117, top: 550, background: sheet, border: `2px solid ${rule}`, boxShadow: '0 22px 42px #3d291e35', padding: '70px 55px 75px', transform: `translateY(${63 * (1 - progress)}px) rotate(${-2 * progress}deg)`, clipPath: `inset(0 0 ${65 * (1 - progress)}% 0)` }}>
      <div style={{ color: rust, font: `25px ${mono}`, letterSpacing: 3.5, marginBottom: 30 }}>DEVLOOT / OPEN SOURCE</div>
      <div style={{ font: `600 105px/.96 ${sans}`, letterSpacing: -4 }}>{followBanner.title}</div>
      <div style={{ font: `italic 400 75px/1.02 ${serif}`, color: rust, marginTop: 21, letterSpacing: -3 }}>{followBanner.subtitle}</div>
    </div>
    <DevlootBird pose="shipping" size={310} top={1085} right={145} delay={10}/>
    <div style={{ position: 'absolute', left: 91, right: 115, top: 1705, borderTop: `2px solid ${rule}`, paddingTop: 20, color: '#6c5547', font: `24px ${mono}`, letterSpacing: 2 }}>FIND YOUR NEXT PROJECT.</div>
  </Paper>;
}

export function PaperCutReel({ beats, captions, audio, tap, repo, credits }: ReelProps) {
  const { durationInFrames, fps } = useVideoConfig();
  const bannerStart = Math.max(0, durationInFrames - Math.round(followBanner.seconds * fps));
  return <>
    <Paper>
      <div style={{ position: 'absolute', left: 86, right: 112, top: 153, borderBottom: `2px solid ${rule}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 17 }}>
        <Wordmark/><span style={{ color: '#745d4a', font: `22px ${mono}`, letterSpacing: 3 }}>REPO NOTES</span>
      </div>
      {beats.map((beat, index) => <Sequence key={beat.label} from={beat.start} durationInFrames={beat.end - beat.start}>
        <PaperScene beat={beat} index={index} repo={repo}/>
      </Sequence>)}
      <PaperCaptions cues={captions}/>
      <div style={{ position: 'absolute', left: 86, right: 113, top: 1688, borderTop: `2px solid ${rule}`, paddingTop: 16, color: '#654d3c', font: `20px/1.4 ${mono}` }}>
        <div style={{ color: rust, fontSize: 25 }}>{repo}</div>{credits}{!audio && ' / SILENT DRAFT'}
      </div>
    </Paper>
    {beats.length > 0 && <Sequence from={bannerStart}><FollowCard/></Sequence>}
    {audio && <Audio src={audio}/>}
    {tap && beats.slice(0, -1).map(beat => <Sequence key={beat.label} from={beat.start + Math.min(12, beat.end - beat.start - 1)} durationInFrames={5}><Audio src={tap} volume={0.26}/></Sequence>)}
  </>;
}
