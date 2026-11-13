import { AbsoluteFill, Audio, Easing, Img, interpolate, Sequence, useCurrentFrame, useVideoConfig } from 'remotion';
import type { MotionBeat, MotionStyle } from '../shared/motion';
import { Demo, type ReelMedia } from './footage';
import { PaperCutReel } from './paper-cut';
import { PixelCutReel } from './pixel-cut';
import { followBanner } from '../shared/script';
import type { Caption } from '../shared/types';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-mono/400.css';

export const motionFormat = { id: 'MotionReel', width: 1080, height: 1920, fps: 30 };
export type { ReelMedia } from './footage';
export type ReelBeat = { label: string; headline: string; evidence: string; start: number; end: number; media: ReelMedia[]; editorial?: MotionBeat['editorial'] };
export type ReelProps = {
  style: MotionStyle; name: string; repo: string; color: string; credits: string;
  beats: ReelBeat[]; captions: Caption[]; frames: number; audio?: string; tap?: string; pixelFullFrame?: boolean; readme?: { src: string; height: number };
  closingBanner?: { title: string; subtitle: string };
};

const mono = 'IBM Plex Mono, monospace';
const display = 'Barlow Condensed, sans-serif';
const sans = 'IBM Plex Sans, sans-serif';
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

function FootageFrame({ media, color, gallery, counter }: { media: ReelMedia; color: string; gallery: boolean; counter?: string }) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const phase = frame / Math.max(1, durationInFrames - 1);
  const entrance = interpolate(phase, [0, 0.1], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const drift = interpolate(phase, [0.1, 0.24, 0.83], [0, -0.065, 0], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const departure = interpolate(phase, [0.86, 1], [0, 1], { ...clamp, easing: Easing.in(Easing.quad) });
  return <div style={{ position: 'absolute', top: gallery ? 605 : 630, left: 78, right: 106, scale: 0.84 + 0.21 * entrance + drift - 0.16 * departure,
    translate: `0 ${34 * (1 - entrance) - 14 * departure}px`, border: '1px solid #464748', background: '#1a1c1e' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 13, height: 56, padding: '0 22px', font: `23px ${mono}`, color: '#e5e5da' }}>
      <span style={{ width: 11, height: 11, borderRadius: '50%', background: color }}/>{media.label}<span style={{ marginLeft: 'auto', color: '#a9aba5', fontSize: 19 }}>{counter ?? `REPO ${media.frames ? 'DEMO' : 'STILL'}`}</span>
    </div>
    <div style={{ width: '100%', height: gallery ? 560 : 526, overflow: 'hidden', background: '#101113' }}><Demo media={media}/></div>
  </div>;
}

function Shot({ beat, index, total, color }: { beat: ReelBeat; index: number; total: number; color: string }) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const closing = index === total - 1;
  const arrive = interpolate(frame, [0, 9], [30, 0], { ...clamp, easing: Easing.out(Easing.cubic) });
  const gallery = index === 2;
  return <AbsoluteFill>
    <div style={{ position: 'absolute', top: 325, left: 78, right: 124, translate: `0 ${arrive}px` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, color, font: `28px ${mono}`, textTransform: 'uppercase', letterSpacing: 3 }}>
        <span style={{ width: 18, height: 18, background: color }}/>{beat.label}
      </div>
      <div style={{ font: `700 ${beat.headline.length > 30 ? 91 : 109}px/.88 ${display}`, textTransform: 'uppercase', marginTop: 20, textWrap: 'balance' }}>{beat.headline}</div>
    </div>
    {beat.media.map((media, i) => {
      const start = Math.floor(i * durationInFrames / beat.media.length);
      const end = Math.floor((i + 1) * durationInFrames / beat.media.length);
      const counter = beat.media.length > 1 ? `${i + 1} / ${beat.media.length}` : undefined;
      return <Sequence key={media.src} from={start} durationInFrames={end - start} layout="none">
        <FootageFrame media={media} color={color} gallery={gallery} counter={counter}/>
      </Sequence>;
    })}
    {!closing && <div style={{ position: 'absolute', top: 1251, left: 80, right: 112, borderLeft: `4px solid ${color}`, paddingLeft: 20, color: '#c7c9c0', fontSize: 31, lineHeight: 1.2 }}>{beat.evidence}</div>}
  </AbsoluteFill>;
}

function Captions({ cues, color, overlayTop, outline }: { cues: Caption[]; color: string; overlayTop?: number; outline?: boolean }) {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const time = (frame + 0.5) / fps;
  const cue = cues.find(c => c.start <= time && time < c.end);
  if (!cue) return null;
  const words = cue.words || [];
  const active = words.findIndex((word, i) => {
    const next = words[i + 1];
    return word.start <= time && time < (next && next.start - word.end <= 0.22 ? next.start : word.end);
  });
  const overlay = overlayTop !== undefined;
  return <div style={{ position: 'absolute', left: 78, right: 134, top: overlayTop ?? 1385, minHeight: 172, display: 'grid', placeItems: 'center', textAlign: 'center', font: overlay ? `600 ${cue.text.length > 32 ? 63 : 74}px/1.04 ${sans}` : `700 ${cue.text.length > 32 ? 76 : 88}px/.99 ${display}`, textTransform: overlay ? undefined : 'uppercase', filter: 'drop-shadow(0 3px 4px #000a)' }}>
    <div style={{ overflowWrap: 'anywhere', textWrap: 'balance' }}>{words.map((word, i) => <span key={i}>
      <span style={{ padding: !overlay && i === active ? '0 .13em .055em' : undefined, borderRadius: 13, boxDecorationBreak: 'clone', background: !overlay && i === active ? color : undefined, color: i === active ? (overlay ? color : '#111214') : '#fff', WebkitTextStroke: outline && i !== active ? '8px #101214' : undefined, paintOrder: outline ? 'stroke fill' : undefined }}>{word.text}</span>{i < words.length - 1 && ' '}
    </span>)}</div>
  </div>;
}

function TiledReel({ repo, name, color, credits, beats, captions, audio }: ReelProps) {
  const frame = useCurrentFrame();
  const current = Math.max(0, beats.findIndex(beat => frame < beat.end));
  return <AbsoluteFill style={{ backgroundColor: '#111315', backgroundImage: 'radial-gradient(ellipse at 50% 45%, #26282b 0, #111315 66%)', color: '#f9f8ec', fontFamily: 'IBM Plex Sans, sans-serif' }}>
    <div style={{ position: 'absolute', top: 158, left: 78, right: 106, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #4b4e49', paddingBottom: 22 }}>
      <div style={{ fontSize: 47, letterSpacing: -2 }}>devloot<span style={{ color }}>.</span></div>
      <span style={{ color: '#bfc1b8', font: `23px ${mono}`, letterSpacing: 2 }}>MOTION REELS</span>
    </div>
    <div style={{ position: 'absolute', top: 264, left: 78, right: 100, font: `24px ${mono}`, color: '#bfc1b8' }}>{repo}</div>
    {beats.map((beat, i) => <Sequence key={beat.label} from={beat.start} durationInFrames={beat.end - beat.start}>
      <Shot beat={beat} index={i} total={beats.length} color={color}/>
    </Sequence>)}
    <Captions cues={captions} color={color}/>
    <div style={{ position: 'absolute', top: 1630, left: 78, right: 114, font: `23px ${mono}`, color: '#bfc1b8' }}>
      <div style={{ display: 'flex', gap: 7, marginBottom: 19 }}>
        {beats.map((beat, i) => <div key={beat.label} style={{ background: '#3d413e', flex: beat.end - beat.start, height: 6 }}><div style={{ height: 6, width: `${i < current ? 100 : i > current ? 0 : (frame - beat.start) / (beat.end - beat.start) * 100}%`, background: color }}/></div>)}
      </div>
      {credits || name}{!audio && '  /  SILENT DRAFT'}
    </div>
    {audio && <Audio src={audio}/>}
  </AbsoluteFill>;
}

function footageTimeline(beats: ReelBeat[]) {
  const shots = beats.slice(0, -1).flatMap(beat => {
    const weights = beat.media.map(media => media.frames ? 3 : 1);
    const totalWeight = weights.reduce((total, weight) => total + weight, 0);
    const freeFrames = beat.end - beat.start - weights.length;
    let weightUsed = 0;
    return beat.media.map((media, index) => {
      const start = beat.start + index + Math.floor(freeFrames * weightUsed / totalWeight);
      weightUsed += weights[index];
      const end = beat.start + index + 1 + Math.floor(freeFrames * weightUsed / totalWeight);
      return { start, end, media };
    });
  });
  const closing = beats.at(-1);
  const previous = shots.at(-1);
  if (closing && previous?.media.frames) previous.end = closing.end;
  else if (closing) {
    const media = [...shots].reverse().find(shot => shot.media.frames)?.media ?? closing.media[0];
    if (media) shots.push({ start: closing.start, end: closing.end, media });
  }
  return shots;
}

function BleedFootage({ media }: { media: ReelMedia }) {
  const frame = useCurrentFrame();
  const { durationInFrames, width, height } = useVideoConfig();
  const zoom = interpolate(frame, [0, durationInFrames], [1.015, 1.06], clamp);
  // Preserve wide footage by extending its edges instead of cropping away the action.
  if (media.aspectRatio <= 0.73) return <AbsoluteFill style={{ scale: zoom }}><Demo media={media} fit="cover"/></AbsoluteFill>;
  const pictureHeight = Math.min(height, width / media.aspectRatio * 1.12);
  return <AbsoluteFill>
    <AbsoluteFill style={{ filter: 'blur(48px) brightness(.62) saturate(.8)', scale: 1.13 }}><Demo media={media} fit="cover"/></AbsoluteFill>
    <div style={{ position: 'absolute', left: 0, right: 0, height: pictureHeight, top: (height - pictureHeight) * 0.56, scale: zoom,
      maskImage: 'linear-gradient(to bottom, transparent, black 13%, black 87%, transparent)' }}><Demo media={media} fit="cover"/></div>
  </AbsoluteFill>;
}

function FullBleedReel({ repo, name, color, credits, beats, captions, audio, readme }: ReelProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const opening = beats[0];
  const isOpening = opening && frame < opening.end;
  const scrollFrames = readme && opening ? Math.min(6 * fps, Math.floor(opening.end * 0.67)) : 0;
  const scrolling = frame < scrollFrames;
  const titleOpacity = interpolate(frame, [fps * 2.5, fps * 3.05], [1, 0], clamp);
  return <AbsoluteFill style={{ background: '#101315', overflow: 'hidden', color: '#fff', fontFamily: sans }}>
    {footageTimeline(beats).filter(shot => shot.end > scrollFrames).map(({ start, end, media }) => {
      const from = Math.max(start, scrollFrames);
      return <Sequence key={start} from={from} durationInFrames={end - from}><BleedFootage media={media}/></Sequence>;
    })}
    {readme && scrollFrames > 0 && <Sequence durationInFrames={scrollFrames}><ReadmeScroll {...readme}/></Sequence>}
    <AbsoluteFill style={{ background: scrolling ? 'linear-gradient(180deg,transparent 64%,#070b109e 100%)' : 'linear-gradient(180deg,#070b10ed 0%,#070b10c9 13%,#070b1054 27%,transparent 43%,transparent 60%,#070b1080 79%,#070b10f2 100%)' }}/>
    {!scrolling && <div style={{ position: 'absolute', top: 151, left: 78, right: 136, color: '#ecefeb', font: `27px ${mono}`, display: 'flex', alignItems: 'center', gap: 15 }}>
      <span style={{ background: color, width: 30, height: 4 }}/>{repo}
    </div>}
    {!readme && isOpening && titleOpacity > 0 && <div style={{ position: 'absolute', top: 237, left: 76, right: 150, opacity: titleOpacity, font: `600 102px/.98 ${sans}`, letterSpacing: -4 }}>{opening.headline}</div>}
    <Captions cues={captions} color={readme ? '#f6d757' : color} overlayTop={readme ? undefined : isOpening ? 1390 : 233} outline={!!readme}/>
    <div style={{ position: 'absolute', left: 78, right: 132, top: 1640, borderTop: '1px solid #ffffff59', paddingTop: 19 }}>
      <div style={{ color: '#fff', fontSize: 40, fontWeight: 600, letterSpacing: -1.5 }}>devloot<span style={{ color }}>.</span></div>
      <div style={{ marginTop: 10, color: '#e0e5e7', font: `21px ${mono}` }}>{scrolling ? 'Pinned README snapshot' : credits || name}{!audio && '  /  SILENT DRAFT'}</div>
    </div>
    {audio && <Audio src={audio}/>}
  </AbsoluteFill>;
}

function ReadmeScroll({ src, height }: { src: string; height: number }) {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const hold = Math.min(Math.round(fps * 0.55), durationInFrames - 1);
  const travel = Math.min(Math.max(0, height - motionFormat.height), durationInFrames / fps * 130);
  const y = interpolate(frame, [hold, durationInFrames], [0, -travel], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  return <AbsoluteFill style={{ overflow: 'hidden', background: '#fff' }}>
    <Img src={src} style={{ width: motionFormat.width, height, translate: `0 ${y}px` }}/>
  </AbsoluteFill>;
}

function FollowBanner() {
  const frame = useCurrentFrame();
  const arrival = interpolate(frame, [0, 12], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  return <AbsoluteFill style={{ background: '#0b1015', color: '#f9faf2', fontFamily: sans, justifyContent: 'center', padding: '0 90px 116px', opacity: arrival }}>
    <div style={{ borderTop: '8px solid #d8f36a', background: '#171e24', padding: '65px 52px 76px', translate: `0 ${38 * (1 - arrival)}px` }}>
      <div style={{ fontSize: 55, fontWeight: 600, letterSpacing: -2, marginBottom: 88 }}>devloot<span style={{ color: '#d8f36a' }}>.</span></div>
      <div style={{ font: `600 90px/1 ${sans}`, letterSpacing: -4 }}>{followBanner.title}</div>
      <div style={{ color: '#d8f36a', marginTop: 24, font: `600 63px/1.06 ${sans}`, letterSpacing: -2 }}>{followBanner.subtitle}</div>
    </div>
  </AbsoluteFill>;
}

export function MotionReel(props: ReelProps) {
  if (props.style === 'pixel-cut') return <PixelCutReel {...props}/>;
  return props.style === 'paper-cut' ? <PaperCutReel {...props}/> : <StandardReel {...props}/>;
}

function StandardReel(props: ReelProps) {
  const { durationInFrames, fps } = useVideoConfig();
  const bannerFrames = Math.min(durationInFrames, Math.round(followBanner.seconds * fps));
  return <>
    {props.style === 'tiled' ? <TiledReel {...props}/> : <FullBleedReel {...props}/>}
    {props.beats.length > 0 && <Sequence from={durationInFrames - bannerFrames} durationInFrames={bannerFrames}><FollowBanner/></Sequence>}
  </>;
}
