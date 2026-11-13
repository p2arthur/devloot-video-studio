import { Img, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import laptop from '../assets/branding/devloot-bird/base.png';
import spotted from '../assets/branding/devloot-bird/bounty-spotted.png';
import shipping from '../assets/branding/devloot-bird/shipping-pr.png';

const poses = { laptop, spotted, shipping };
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

export function DevlootBird({ pose, size, top, right, delay, exitAt }: {
  pose: keyof typeof poses; size: number; top: number; right: number; delay: number; exitAt?: number;
}) {
  const frame = useCurrentFrame() - delay;
  const { fps } = useVideoConfig();
  if (frame < 0 || (exitAt !== undefined && frame >= exitAt)) return null;
  const arrival = spring({ frame, fps, config: { damping: 13, stiffness: 166, mass: 0.75 } });
  const departure = exitAt === undefined ? 0 : interpolate(frame, [exitAt - 10, exitAt], [0, 1], clamp);
  const flutter = Math.sin(frame / fps * Math.PI * 1.6) * 4 * Math.min(1, arrival);
  const ink = interpolate(frame, [7, 18], [1, 0], clamp);
  const inkOpacity = interpolate(frame, [21, 35], [1, 0], clamp);
  return <div aria-hidden="true" style={{
    position: 'absolute', width: size, height: size, top, right, opacity: 1 - departure,
    transform: `translate(${65 * (1 - arrival) + 32 * departure}px, ${50 * (1 - arrival) + flutter + 20 * departure}px) rotate(${11 * (1 - arrival)}deg) scale(${0.72 + 0.28 * arrival - 0.1 * departure})`,
    transformOrigin: '60% 82%',
  }}>
    <Img src={poses[pose]} alt="" style={{ display: 'block', width: '100%', height: '100%', objectFit: 'contain', filter: 'drop-shadow(0 9px 12px #37251b36)' }}/>
    <svg viewBox="0 0 84 62" width="36%" style={{ position: 'absolute', right: '-6%', top: '-7%', opacity: inkOpacity }}>
      <path d="M10 39q-2-11-7-19 M31 27q5-13 5-23 M48 35q14-7 25-11" pathLength="1" fill="none" stroke="#a7472f" strokeWidth="4" strokeLinecap="round" strokeDasharray="1" strokeDashoffset={ink}/>
    </svg>
  </div>;
}
