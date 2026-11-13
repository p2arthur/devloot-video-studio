import { instagramFollowCta, withClosingCta } from './script';

export type MotionAsset = {
  label: string; path: string; pixelCrop?: boolean; pixelWeight?: number;
  crop?: { x: number; y: number; width: number; height: number };
  githubAttachment?: { id: string; issue: number; credit: string };
  sourceView?: 'readme' | { from: number; to: number };
};
export const motionStyles = ['tiled', 'full-bleed', 'scroll-and-demo', 'paper-cut', 'pixel-cut'] as const;
export type MotionStyle = typeof motionStyles[number];
export const defaultMotionStyle: MotionStyle = 'pixel-cut';
export type MotionBeat = {
  label: string;
  headline: string;
  narration: string;
  evidence: string;
  source: string;
  assets: number[];
  clipStart?: number;
  editorial?: { emphasis?: string; prompt?: string; stamp?: string; notes?: string[] };
};
export type MotionCandidate = {
  id: string;
  name: string;
  repo: string;
  commit: string;
  category: string;
  pitch: string;
  readmePath?: string;
  color: string;
  credits: string;
  license: string;
  poster?: string;
  pixelFullFrame?: boolean;
  ctaPosition?: 'middle';
  assets: MotionAsset[];
  beats: MotionBeat[];
};
export type MotionExport = {
  video: string;
  cover: string;
  subtitles: string;
  manifest: string;
  duration: number;
  narrated: boolean;
  narration: string[];
  style?: MotionStyle;
};
export type MotionRequest = { narration: string[]; narrated: boolean; style: MotionStyle };
export const motionProjectId = (id: string) => `motion:${id}`;
const encodedPath = (path: string) => path.split('/').map(encodeURIComponent).join('/');
export const motionSource = (candidate: MotionCandidate, file: string) => {
  const [path, fragment] = file.split('#');
  return `https://github.com/${candidate.repo}/blob/${candidate.commit}/${encodedPath(path)}${fragment ? `#${fragment}` : ''}`;
};
export const motionRaw = (candidate: MotionCandidate, asset: Pick<MotionAsset, 'path' | 'githubAttachment'>) =>
  asset.githubAttachment
    ? `https://github.com/user-attachments/assets/${encodeURIComponent(asset.githubAttachment.id)}`
    : `https://raw.githubusercontent.com/${candidate.repo}/${candidate.commit}/${encodedPath(asset.path)}`;
export const motionWords = (narration: string[]) => narration.join(' ').trim().split(/\s+/).filter(Boolean).length;
export const withMotionFollowCta = (narration: string[], position?: 'middle') => narration.map((line, index) =>
  index === (position === 'middle' ? Math.floor(narration.length / 2) : narration.length - 1)
    ? withClosingCta(line, instagramFollowCta) : line);
export const motionLimits = { minWords: 45, maxWords: 135, beatCharacters: 330 };
