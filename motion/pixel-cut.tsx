import type { ReactNode } from 'react';
import { AbsoluteFill, Audio, Easing, Img, Sequence, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import map from '../assets/branding/devloot-pixel/community-world-pixels.svg';
import mark from '../assets/branding/devloot-pixel/mark.svg';
import { followBanner } from '../shared/script';
import type { Caption } from '../shared/types';
import type { ReelBeat, ReelProps } from './composition';
import { CrowSticker } from './crow-sticker';
import { Demo, type ReelMedia } from './footage';

const ink = '#111719';
const white = '#f2f5f5';
const coral = '#f5876b';
const brandDomain = 'devloot.xyz';
const mono = 'IBM Plex Mono, monospace';
const display = 'Barlow Condensed, sans-serif';
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const glide = { ...clamp, easing: Easing.inOut(Easing.cubic) };
const settle = { ...clamp, easing: Easing.out(Easing.cubic) };
const labelStyle = { font: `24px ${mono}`, letterSpacing: 1.5, textTransform: 'uppercase' } as const;

function PixelMap({ feature = false }: { feature?: boolean }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const seconds = frame / fps;
  const reveal = feature ? interpolate(frame, [0, 22], [0, 1], settle) : 1;
  const scale = feature ? interpolate(frame, [0, 87], [0.98, 1.17], settle) : 1.45;
  return <div aria-hidden="true" style={{
    position: 'absolute', left: 30, right: 30, top: feature ? 388 : 1040, height: feature ? 570 : 510,
    overflow: 'hidden', transform: `translateX(${Math.sin(seconds * 0.9) * 25}px) scale(${scale})`,
    clipPath: `inset(0 ${100 - Math.ceil(reveal * 30) * 100 / 30}% 0 0)`,
    maskImage: 'linear-gradient(90deg,transparent,black 13%,black 87%,transparent)',
  }}>
    <div style={{ width: '100%', height: '100%', background: feature ? coral : '#568c91', opacity: feature ? 0.58 : 0.26,
      mask: `url(${map}) center / contain no-repeat` }}/>
    {feature && <div style={{ position: 'absolute', top: 40, bottom: 55, width: 36, left: `${reveal * 100}%`,
      background: `linear-gradient(90deg,transparent,${coral}a0)`, opacity: 1 - reveal }}/>}
  </div>;
}

function PixelBackdrop({ children }: { children: ReactNode }) {
  return <AbsoluteFill style={{ overflow: 'hidden', background: ink, color: white, fontFamily: 'IBM Plex Sans, sans-serif' }}>
    <AbsoluteFill style={{
      backgroundImage: 'radial-gradient(#b4d3d339 1.5px, transparent 1.5px), linear-gradient(140deg, #263337, transparent 62%)',
      backgroundSize: '14px 14px, 100% 100%',
      opacity: 0.72,
    }}/>
    {children}
  </AbsoluteFill>;
}

function BrandBar() {
  return <div style={{ position: 'absolute', top: 147, left: 74, right: 131, height: 76, display: 'flex', alignItems: 'center',
    justifyContent: 'space-between', borderBottom: '2px solid #e8f5f559' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 15, font: '600 41px IBM Plex Sans, sans-serif', letterSpacing: -2 }}>
      <span style={{ display: 'grid', placeItems: 'center', width: 58, height: 58, background: '#923e2f' }}><Img src={mark} alt="" width={40} height={40}/></span>
      {brandDomain}
    </div>
    <span style={{ ...labelStyle, color: '#e3eaea' }}>Repo notes</span>
  </div>;
}

function PixelWipe() {
  const frame = useCurrentFrame();
  if (frame >= 12) return null;
  return <AbsoluteFill aria-hidden="true">
    {Array.from({ length: 7 }, (_, row) => {
      const life = frame - (row % 3);
      const span = Math.max(0, Math.ceil((1 - Math.abs(life - 3) / 7) * 12));
      return <div key={row} style={{
        position: 'absolute', top: `${row * 100 / 7}%`, height: `${100 / 7 + 0.1}%`, width: `${span * 3}%`,
        ...(row % 2 ? { right: 0, borderLeft: `8px solid ${coral}` } : { left: 0, borderRight: `8px solid ${coral}` }),
        background: ink, opacity: span ? 0.72 : 0,
      }}/>;
    })}
  </AbsoluteFill>;
}

function DemoShot({ media, first, fullFrame }: { media: ReelMedia; first: boolean; fullFrame: boolean }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const close = media.pixelCrop || media.aspectRatio < 1;
  const grow = interpolate(frame, [0, fps * 2.35], [0, 1], glide);
  const phase = frame / fps * 1.45;
  const breathe = (1 - Math.cos(phase)) / 2;
  const pictureHeight = fullFrame ? height : media.sourceView ? 630 : close ? 1100 + 290 * grow : Math.min(1060, width / media.aspectRatio * (1.02 + 0.1 * grow));
  const top = fullFrame ? 0 : media.sourceView ? 534 : close ? 432 - 158 * grow : 825 - pictureHeight * 0.46;
  const zoom = fullFrame || media.sourceView ? 1 : 1.015 + (close ? 0.042 : 0.027) * breathe;
  return <>
    <div style={{ position: 'absolute', left: 0, right: 0, top, height: pictureHeight,
      overflow: 'hidden', background: '#0c1316', borderBlock: fullFrame ? undefined : '2px solid #d8e7e850' }}>
      <AbsoluteFill style={{ transform: `translateX(${close && !fullFrame && !media.sourceView ? Math.sin(phase) * 16 : 0}px) scale(${zoom})` }}>
        <Demo media={media} fit={media.sourceView ? 'contain' : 'cover'}/>
      </AbsoluteFill>
      {!fullFrame && !media.sourceView && <AbsoluteFill style={{ background: 'linear-gradient(180deg,#0b121485 0%,transparent 24%,transparent 76%,#0b1214b8 100%)' }}/>}
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, opacity: 0.12,
        backgroundImage: 'repeating-linear-gradient(0deg,transparent 0px,transparent 5px,#080f13 6px,#080f13 7px)',
        maskImage: 'linear-gradient(90deg,black,transparent 16%,transparent 84%,black)' }}/>
      <div aria-hidden="true" style={{ position: 'absolute', bottom: 39, left: 47, width: 28, height: 28,
        borderLeft: `5px solid ${coral}`, borderBottom: `5px solid ${coral}` }}/>
    </div>
    {!first && <PixelWipe/>}
  </>;
}

function Chapter({ beat, index, name, fullFrame }: { beat: ReelBeat; index: number; name: string; fullFrame: boolean }) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const entry = index === 0 ? 1 : interpolate(frame, [0, 12], [0, 1], settle);
  const hold = Math.max(1, Math.min(69, durationInFrames - 15));
  const leave = interpolate(frame, [hold, hold + 14], [0, 1], settle);
  const details = beat.editorial?.notes ?? (index === 1 && beat.editorial?.stamp ? [beat.editorial.stamp] : []);
  const accent = beat.editorial?.emphasis;
  const start = accent ? beat.headline.toLowerCase().indexOf(accent.toLowerCase()) : -1;
  const end = start + (accent?.length ?? 0);
  const headline = start < 0 ? beat.headline : <>
    {beat.headline.slice(0, start)}<span style={{ color: coral }}>{beat.headline.slice(start, end)}</span>{beat.headline.slice(end)}
  </>;
  return <>
    <AbsoluteFill style={{ background: fullFrame
      ? `linear-gradient(180deg,${ink} 0%,${ink}d9 15%,${ink}40 25%,transparent 35%,transparent 64%,${ink}9c 79%,${ink}ef 93%,${ink} 100%)`
      : `linear-gradient(180deg,${ink} 0%,${ink}eb 16%,${ink}ad 23%,transparent 39%,transparent 68%,${ink}e6 83%,${ink} 95%)` }}/>
    <AbsoluteFill aria-hidden="true" style={{
      background: 'radial-gradient(#93b7b939 1.5px,transparent 1.5px) 0 0 / 14px 14px',
      maskImage: 'linear-gradient(180deg,black,transparent 25%,transparent 73%,black)',
      opacity: 0.56,
    }}/>
    <div style={{ position: 'absolute', top: 246, left: 74, right: 142, color: '#e4ebeb', ...labelStyle }}>
      <span style={{ color: coral }}>{String(index + 1).padStart(2, '0')} / </span>{beat.label}
      {index === 1 && <span style={{ marginLeft: 23, textTransform: 'none' }}>{name}</span>}
    </div>
    <div style={{
      position: 'absolute', top: 288, left: 72, right: 139, font: `700 ${beat.headline.length > 35 ? 102 : 118}px/.88 ${display}`,
      textTransform: 'uppercase', textWrap: 'balance', overflowWrap: 'anywhere', letterSpacing: -1.8, opacity: 1 - leave,
      transform: `translateY(${30 * (1 - entry) - 32 * leave}px)`,
      clipPath: `inset(0 ${100 - Math.ceil(entry * 20) * 5}% 0 0)`,
    }}>{headline}</div>
    {details.length > 0 && frame >= hold + 8 && <div style={{ position: 'absolute', top: 305, left: 74, right: 139, display: 'flex', flexWrap: 'wrap', gap: 11 }}>
      {details.map((detail, i) => {
        const reveal = interpolate(frame, [hold + 8 + i * 6, hold + 22 + i * 6], [0, 1], settle);
        return <span key={detail} style={{ ...labelStyle, color: white, padding: '12px 14px', background: '#19282c',
          borderLeft: `7px solid ${coral}`, clipPath: `inset(0 ${100 - Math.ceil(reveal * 16) * 6.25}% 0 0)` }}>{detail}</span>;
      })}
    </div>}
  </>;
}

function PixelScene({ beat, index, name, fullFrame }: { beat: ReelBeat; index: number; name: string; fullFrame: boolean }) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const shots = pixelShots(beat.media, durationInFrames);
  const activeMedia = shots.find(shot => shot.from <= frame && frame < shot.until)?.media;
  const reveal = beat.label === 'Gallery' ? shots[1] ?? shots[0] : undefined;
  return <AbsoluteFill>
    {shots.map(({ media, from, until }, position) =>
      <Sequence key={position} from={from} durationInFrames={until - from} layout="none">
        <DemoShot media={media} first={index === 0 && position === 0} fullFrame={fullFrame}/>
      </Sequence>)}
    <Chapter beat={beat} index={index} name={name} fullFrame={fullFrame}/>
    {activeMedia && <div style={{ position: 'absolute', top: 1389, left: 74, color: coral, ...labelStyle, fontSize: 21 }}>
      <span style={{ display: 'inline-block', width: 12, height: 12, background: coral, marginRight: 13 }}/>{activeMedia.label}
    </div>}
    {index === 1 && <CrowSticker pose="thinking" size={240} top={1073} left={72} delay={0.9} hold={2.45}/>}
    {reveal && <Sequence from={reveal.from} durationInFrames={reveal.until - reveal.from} layout="none">
      <CrowSticker pose="surprise" size={244} top={1068} left={72} delay={0.15} hold={1.95}/>
    </Sequence>}
    {beat.label === 'Use' && <CrowSticker pose="learning" size={252} top={1060} left={72} delay={0.65} hold={2.5}/>}
  </AbsoluteFill>;
}

function CaptionText({ cue, time, highlight }: { cue: Caption; time: number; highlight: string }) {
  return cue.words?.length ? cue.words.map((word, i) => <span key={i} style={{
    color: word.start <= time && time < word.end ? highlight : undefined,
  }}>{i > 0 ? ' ' : ''}{word.text}</span>) : cue.text;
}

function PixelCaptions({ cue, time, fullFrame }: { cue: Caption; time: number; fullFrame: boolean }) {
  return <div style={{
    position: 'absolute', top: 1440, left: 72, right: 146, minHeight: 137, display: 'flex', alignItems: 'center',
    font: `600 ${cue.text.length > 40 ? 57 : 65}px/.99 IBM Plex Sans, sans-serif`,
    letterSpacing: -1.5, textWrap: 'balance', overflowWrap: 'anywhere', textShadow: '0 3px 12px #0a1115',
  }}><div style={fullFrame ? { background: '#111719e8', padding: '12px 19px 15px', borderRadius: 8 } : undefined}>
    <CaptionText cue={cue} time={time} highlight={coral}/>
  </div></div>;
}

const balloonCream = '#fff0cf';

function SpeechBalloon({ children, left, top, tail = 1 }: {
  children: ReactNode; left: number; top: number; tail?: number;
}) {
  return <div style={{ position: 'absolute', left, top, right: 134 }}>
    <svg aria-hidden="true" width={55} height={62} viewBox="0 0 55 62" style={{ position: 'absolute', left: -48, top: 38, opacity: tail }}>
      <path d="M55 5H42V15H32V25H21V35H5V43H25V52H39V57H55Z" fill={balloonCream} stroke={ink} strokeWidth={4}/>
    </svg>
    <div style={{ position: 'relative', padding: '23px 29px', background: balloonCream, color: ink, border: `4px solid ${ink}`,
      borderRadius: 13, boxShadow: '8px 8px 0 #0b1015ad', minHeight: 155, display: 'grid', alignContent: 'center' }}>
      {children}
    </div>
    <div aria-hidden="true" style={{ position: 'absolute', top: 45, left: 0, width: 8, height: 48, background: balloonCream, opacity: tail }}/>
  </div>;
}

function OpeningSpeech({ cue, time, speaking }: { cue: Caption; time: number; speaking: boolean }) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const enter = interpolate(frame, [0, 5], [0, 1], settle);
  const leave = interpolate(frame, [Math.max(0, durationInFrames - 6), durationInFrames], [1, 0], clamp);
  return <AbsoluteFill style={{ opacity: enter * leave }}>
    <SpeechBalloon left={319} top={1377}>
      <div style={{ font: `600 ${cue.text.length > 40 ? 49 : 55}px/1.01 IBM Plex Sans, sans-serif`, letterSpacing: -0.9, overflowWrap: 'anywhere' }}>
        <CaptionText cue={cue} time={time} highlight="#a03927"/>
      </div>
    </SpeechBalloon>
    <CrowSticker pose="talking" speaking={speaking} size={235} top={1323} left={69}/>
  </AbsoluteFill>;
}

function PixelFollow({ crowFrames, speaking, banner = followBanner }: { crowFrames: number; speaking: boolean; banner?: { title: string; subtitle: string } }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const progress = interpolate(frame, [1, 17], [0, 1], settle);
  const tail = crowFrames > 0 ? progress * interpolate(frame, [Math.max(0, crowFrames - 8), crowFrames], [1, 0], clamp) : 0;
  const center = crowFrames > 0 ? interpolate(frame, [crowFrames, crowFrames + 10], [0, 1], settle) : 1;
  return <PixelBackdrop>
    <PixelMap feature/>
    <PixelWipe/>
    <div style={{ position: 'absolute', top: 162, left: 74, right: 133, display: 'flex', alignItems: 'center', gap: 23 }}>
      <div style={{ display: 'grid', placeItems: 'center', width: 126, height: 126, background: '#923e2f', boxShadow: `8px 8px 0 ${coral}` }}>
        <Img src={mark} alt="" width={95} height={95}/>
      </div>
      <div><div style={{ font: '600 59px IBM Plex Sans, sans-serif', letterSpacing: -3 }}>{brandDomain}</div>
        <div style={{ ...labelStyle, color: coral }}>Find your next project</div></div>
    </div>
    <AbsoluteFill style={{ opacity: progress, translate: `${-135 * center}px ${25 * (1 - progress)}px` }}>
      <SpeechBalloon left={372} top={857} tail={tail}>
        <div style={{ font: `700 ${banner.title.length > 18 ? 60 : 70}px/.91 ${display}`, textTransform: 'uppercase', whiteSpace: banner.title.length > 18 ? 'normal' : 'nowrap', textWrap: 'balance', color: '#a03927' }}>{banner.title}</div>
        <div style={{ font: '600 47px/1.03 IBM Plex Sans, sans-serif', marginTop: 14 }}>{banner.subtitle}</div>
      </SpeechBalloon>
    </AbsoluteFill>
    {crowFrames > 0 && <CrowSticker pose="talking" speaking={speaking} size={294} top={772} left={74} hold={crowFrames / fps}/>}
  </PixelBackdrop>;
}

function pixelShots(media: ReelMedia[], duration: number) {
  const totalWeight = media.reduce((sum, shot) => sum + (shot.pixelWeight ?? 1), 0);
  const free = duration - media.length;
  let used = 0;
  return media.map((shot, position) => {
    const from = position + Math.floor(free * used / totalWeight);
    used += shot.pixelWeight ?? 1;
    const until = position + 1 + Math.floor(free * used / totalWeight);
    return { media: shot, from, until };
  });
}

export function PixelCutReel({ beats, captions, audio, tap, name, repo, credits, pixelFullFrame = false, closingBanner }: ReelProps) {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const outro = Math.max(0, closingBanner && beats.length ? beats[beats.length - 1].start : durationInFrames - Math.round(fps * followBanner.seconds));
  const closing = beats.length > 0 && frame >= outro;
  const midroll = beats.find(beat => beat.label === 'Follow');
  const middleFollow = midroll && frame >= midroll.start && frame < midroll.end;
  const time = (frame + 0.5) / fps;
  const caption = captions.find(cue => cue.start <= time && time < cue.end);
  const speaking = !!audio && (caption?.words?.some(word => word.start <= time && time < word.end) ?? !!caption);
  const opening = beats[0];
  const firstLine = audio && opening ? captions.find(cue => cue.end * fps > opening.start && cue.start * fps < opening.end) : undefined;
  const followingLine = firstLine && captions.find(cue => cue.start >= firstLine.end);
  const speechStart = firstLine ? Math.max(opening.start, Math.floor(firstLine.start * fps) - 3) : 0;
  const speechEnd = firstLine ? Math.min(opening.end, outro,
    Math.ceil(firstLine.end * fps) + 6, Math.ceil((followingLine?.start ?? Infinity) * fps)) : 0;
  const openingSpeech = firstLine && frame >= speechStart && frame < speechEnd;
  const closingWords = captions.at(-1);
  const crowFrames = !midroll && audio && closingWords ? Math.max(0, Math.ceil(closingWords.end * fps) + 7 - outro) : 0;
  const cues = new Set(beats.slice(0, -1).flatMap(beat =>
    pixelShots(beat.media, beat.end - beat.start).map(shot => beat.start + shot.from)));
  if (beats.length) cues.add(outro);
  return <>
    {middleFollow ? <Sequence from={midroll.start} durationInFrames={midroll.end - midroll.start}>
      <PixelFollow crowFrames={audio ? midroll.end - midroll.start : 0} speaking={speaking} banner={closingBanner}/>
    </Sequence> : closing ? <Sequence from={outro}><PixelFollow crowFrames={crowFrames} speaking={speaking} banner={closingBanner}/></Sequence> : <PixelBackdrop>
      <PixelMap/>
      {beats.map((beat, index) => <Sequence key={beat.label} from={beat.start} durationInFrames={beat.end - beat.start}>
        <PixelScene beat={beat} index={index} name={name} fullFrame={pixelFullFrame}/>
      </Sequence>)}
      <BrandBar/>
      {openingSpeech
        ? <Sequence from={speechStart} durationInFrames={speechEnd - speechStart} layout="none">
          <OpeningSpeech cue={firstLine} time={time} speaking={speaking}/>
        </Sequence>
        : caption && <PixelCaptions cue={caption} time={time} fullFrame={pixelFullFrame}/>}
      <div style={{ position: 'absolute', top: 1628, left: 74, right: 132 }}>
        <div style={{ display: 'flex', gap: 8, marginBottom: 18 }}>
          {beats.map(beat => <div key={beat.label} style={{ height: 6, flex: beat.end - beat.start, background: '#d6e8eb40' }}>
            <div style={{ width: `${Math.floor(interpolate(frame, [beat.start, beat.end], [0, 20], clamp)) * 5}%`, height: '100%', background: coral }}/>
          </div>)}
        </div>
        <div style={{ color: '#ecf3f3', font: `22px ${mono}` }}>{repo}</div>
        <div style={{ color: '#b6c5c9', font: `17px ${mono}`, marginTop: 6 }}>{credits || name}{!audio && ' / SILENT DRAFT'}</div>
      </div>
    </PixelBackdrop>}
    {audio && <Audio src={audio}/>}
    {tap && [...cues].map(start => <Sequence key={start} from={start} durationInFrames={5}><Audio src={tap} volume={0.24}/></Sequence>)}
  </>;
}
