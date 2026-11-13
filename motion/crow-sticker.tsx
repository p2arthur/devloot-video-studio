import { Img, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import framePack from '../assets/branding/devloot-crow-stop-motion/manifest.json';
import talking1 from '../assets/branding/devloot-crow-stop-motion/talking/01.png';
import talking2 from '../assets/branding/devloot-crow-stop-motion/talking/02.png';
import talking3 from '../assets/branding/devloot-crow-stop-motion/talking/03.png';
import talking4 from '../assets/branding/devloot-crow-stop-motion/talking/04.png';
import talking5 from '../assets/branding/devloot-crow-stop-motion/talking/05.png';
import talking6 from '../assets/branding/devloot-crow-stop-motion/talking/06.png';
import thinking1 from '../assets/branding/devloot-crow-stop-motion/thinking/01.png';
import thinking2 from '../assets/branding/devloot-crow-stop-motion/thinking/02.png';
import thinking3 from '../assets/branding/devloot-crow-stop-motion/thinking/03.png';
import thinking4 from '../assets/branding/devloot-crow-stop-motion/thinking/04.png';
import thinking5 from '../assets/branding/devloot-crow-stop-motion/thinking/05.png';
import thinking6 from '../assets/branding/devloot-crow-stop-motion/thinking/06.png';
import learning1 from '../assets/branding/devloot-crow-stop-motion/learning/01.png';
import learning2 from '../assets/branding/devloot-crow-stop-motion/learning/02.png';
import learning3 from '../assets/branding/devloot-crow-stop-motion/learning/03.png';
import learning4 from '../assets/branding/devloot-crow-stop-motion/learning/04.png';
import learning5 from '../assets/branding/devloot-crow-stop-motion/learning/05.png';
import learning6 from '../assets/branding/devloot-crow-stop-motion/learning/06.png';
import surprise1 from '../assets/branding/devloot-crow-stop-motion/surprise/01.png';
import surprise2 from '../assets/branding/devloot-crow-stop-motion/surprise/02.png';
import surprise3 from '../assets/branding/devloot-crow-stop-motion/surprise/03.png';
import surprise4 from '../assets/branding/devloot-crow-stop-motion/surprise/04.png';
import surprise5 from '../assets/branding/devloot-crow-stop-motion/surprise/05.png';
import surprise6 from '../assets/branding/devloot-crow-stop-motion/surprise/06.png';
import idle1 from '../assets/branding/devloot-crow-stop-motion/idle/01.png';
import idle2 from '../assets/branding/devloot-crow-stop-motion/idle/02.png';
import idle3 from '../assets/branding/devloot-crow-stop-motion/idle/03.png';
import idle4 from '../assets/branding/devloot-crow-stop-motion/idle/04.png';
import idle5 from '../assets/branding/devloot-crow-stop-motion/idle/05.png';
import idle6 from '../assets/branding/devloot-crow-stop-motion/idle/06.png';

const sprites = {
  talking: [talking1, talking2, talking3, talking4, talking5, talking6],
  thinking: [thinking1, thinking2, thinking3, thinking4, thinking5, thinking6],
  learning: [learning1, learning2, learning3, learning4, learning5, learning6],
  surprise: [surprise1, surprise2, surprise3, surprise4, surprise5, surprise6],
  idle: [idle1, idle2, idle3, idle4, idle5, idle6],
};

type CrowPose = keyof typeof sprites;
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

function spriteFrame(pose: CrowPose, seconds: number, speaking: boolean) {
  if (pose === 'talking' && !speaking) return sprites.talking[0];
  const { frames, playback } = framePack.animations[pose];
  const cycleLength = frames.reduce((sum, frame) => sum + frame.ticks, 0);
  const elapsed = Math.floor(seconds * framePack.ticksPerSecond);
  let tick = playback === 'once' ? Math.min(elapsed, cycleLength - 1) : elapsed % cycleLength;
  const index = frames.findIndex(frame => (tick -= frame.ticks) < 0);
  return sprites[pose][index];
}

export function CrowSticker({ pose, size, top, left, delay = 0, hold, speaking = false }: {
  pose: CrowPose; size: number; top: number; left: number; delay?: number; hold?: number; speaking?: boolean;
}) {
  const reelFrame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const frame = reelFrame - Math.round(delay * fps);
  const end = hold === undefined ? Infinity : Math.round(hold * fps);
  if (frame < 0 || frame >= end) return null;

  const arrival = spring({ frame, fps, config: { damping: 15, stiffness: 175, mass: 0.72 } });
  const departure = Number.isFinite(end) ? interpolate(frame, [Math.max(0, end - 9), end], [0, 1], clamp) : 0;
  return <div aria-hidden="true" style={{
    position: 'absolute', width: size, height: size, top, left,
    opacity: interpolate(frame, [0, 4], [0, 1], clamp) * (1 - departure),
    transform: `translate(${-32 * (1 - arrival) - 25 * departure}px, ${35 * (1 - arrival) + 28 * departure}px) scale(${0.83 + 0.17 * arrival - 0.08 * departure})`,
    transformOrigin: '52% 92%',
  }}>
    <Img src={spriteFrame(pose, frame / fps, speaking)} alt="" width={size} height={size}
      style={{ display: 'block', filter: 'drop-shadow(0 10px 18px #090d11ad)' }}/>
  </div>;
}
