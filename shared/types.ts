import type { MotionExport, MotionStyle } from './motion';
import type { QuickGuideArtifact } from './quick-guide';
import { z } from 'zod';
import type { BlogArtifact } from './blog';
import { minimumVideoSeconds } from './script';
import type { CreativeBrief } from './sprint';

export interface SceneVisual { file: string; hash: string; name: string; duration: number; sourceNote: string; }

export const sceneSchema = z.object({
  id: z.string().min(1).max(80), title: z.string().min(1).max(100),
  sectionId: z.string().min(1).max(80), narration: z.string().trim().min(1).max(1600),
  evidence: z.string().max(2000), motion: z.enum(['scroll', 'hold']),
});
export type Scene = z.infer<typeof sceneSchema>;
export const musicSettingsSchema = z.object({ enabled: z.boolean(), selection: z.enum(['auto', 'manual']).optional(), volumeDb: z.number().min(-36).max(-6), ducking: z.boolean() });
export type MusicSettings = z.infer<typeof musicSettingsSchema>;
export const settingsSchema = z.object({
  speechProvider: z.enum(['voicestudio', 'elevenlabs']).optional(),
  provider: z.enum(['manual', 'ollama', 'openrouter']), model: z.string().max(160),
  voiceId: z.string().max(100), voiceModel: z.string().max(100),
  brand: z.string().max(50), accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  targetSeconds: z.number().min(minimumVideoSeconds).max(90),
  openingHeadline: z.boolean().optional(),
  music: musicSettingsSchema.optional(),
});
export type Settings = z.infer<typeof settingsSchema>;
export interface Section { id: string; title: string; text: string; html: string; kind?: 'readme' | 'repository' | 'owner' | 'contributors'; sourceUrl?: string; }
export interface Repository {
  owner: string; name: string; url: string; description: string; stars: number;
  license: string | null; commit: string; importedAt: string; readmePath: string;
  sections: Section[]; warnings: string[];
  context?: { fetchedAt: string; owner?: { login: string; name: string | null; type: string; avatar: string | null; url: string; bio: string | null }; contributors?: { count: number; complete: boolean; accounts: { login: string; avatar: string | null; url: string; contributions: number; type: string }[] }; warnings: string[] };
  metadata?: { fetchedAt: string; forks: number; language: string | null; topics: string[]; createdAt: string; pushedAt: string | null; archived: boolean; homepage: string | null };
}
export interface WordTiming { start: number; end: number; text: string; }
export interface Caption { start: number; end: number; text: string; words?: WordTiming[]; }
export interface SceneTiming { sceneId: string; start: number; end: number; }
export interface VoiceArtifact {
  provider?: 'elevenlabs' | 'voicestudio';
  alignmentEngine?: string;
  key: string; audio: string; duration: number; captions: Caption[]; timings: SceneTiming[];
  characters: number; estimatedUsd: number;
}
export interface MusicArtifact { libraryId?: string; sourceUrl?: string; artist?: string; licenseUrl?: string; contentIdRegistered?: boolean; decision?: { key: string; method: 'jev' | 'fallback'; model?: string; confidence?: number; reason: string; selectedAt: string }; name: string; audio: string; source: string; hash: string; duration: number; }
export interface ExportArtifact {
  id: string; mode: 'draft' | 'final'; target?: 'tiktok'; video: string; srt: string; vtt: string;
  manifest: string; openingPreview?: string; cover?: string; duration: number; createdAt: string; inputHash: string;
}
export interface RepositoryAssessment {
  key: string; generatedAt: string; model: string; rubric: string;
  angles: { angle: string; evidenceIds: string[]; verdict: 'supported' | 'unsupported' | 'unknown'; confidence: number }[];
}
export interface Project {
  commentKeyword?: string;
  blogs?: BlogArtifact[];
  quickGuides?: QuickGuideArtifact[];
  creativeBrief?: CreativeBrief;
  visuals?: Record<string, SceneVisual>;
  id: string; title: string; createdAt: string; updatedAt: string; revision: number;
  repository: Repository; scenes: Scene[]; settings: Settings;
  captures: Record<string, string>; voice?: VoiceArtifact; music?: MusicArtifact; exports: ExportArtifact[];
  scriptOrigin: string; assessment?: RepositoryAssessment;
}
export interface Job {
  id: string; projectId: string; kind: 'script' | 'capture' | 'voice' | 'draft' | 'final' | 'full' | 'tiktok' | 'blog' | 'full-blog' | 'guide' | 'motion';
  motionExport?: MotionExport;
  motionStyle?: MotionStyle;
  status: 'queued' | 'running' | 'done' | 'failed' | 'interrupted';
  progress: number; message: string; createdAt: string; updatedAt: string;
}
export interface Capabilities {
  voicestudio?: { installed: boolean; running: boolean; managed: boolean; message: string };
  jev?: boolean; elevenlabs: boolean; openrouter: boolean; ollama: boolean; ollamaModels: string[];
  ffmpeg: boolean; browser: boolean; voiceId: string; voiceModel: string;
  ollamaModel: string; openrouterModel: string; usdPer1k: number;
}
