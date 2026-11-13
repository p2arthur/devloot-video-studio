import type { CSSProperties } from 'react';
import { Img, interpolate, Loop, OffthreadVideo, useCurrentFrame, useVideoConfig } from 'remotion';

export type ReelMedia = { src: string; label: string; aspectRatio: number; frames?: number; offset?: number; poster?: string; pixelCrop?: boolean; pixelWeight?: number; sourceView?: 'readme' | 'excerpt' };
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

export function Demo({ media, fit = 'contain' }: { media: ReelMedia; fit?: 'cover' | 'contain' }) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const style: CSSProperties = { width: '100%', height: '100%', objectFit: fit };
  if (media.frames) {
    const start = media.offset ?? 0;
    return <Loop durationInFrames={media.frames - start} layout="none">
      <OffthreadVideo src={media.src} muted trimBefore={start} style={style}/>
    </Loop>;
  }
  if (media.sourceView === 'readme') {
    const scroll = interpolate(frame, [0, Math.max(1, durationInFrames - 1)], [95, 520], clamp);
    return <Img src={media.src} style={{ width: '100%', display: 'block', transform: `translateY(-${scroll}px)` }}/>;
  }
  return <Img src={media.src} style={{ ...style, scale: interpolate(frame, [0, durationInFrames], [1, 1.035], clamp) }}/>;
}
