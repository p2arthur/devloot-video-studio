import { z } from 'zod';
import type { Project } from './types';
export const quickGuideVersion = 3;
const sourcedText = z.object({ text:z.string().trim().min(20).max(700), sourceIds:z.array(z.string()).min(1).max(5) });
export const quickGuideSchema = z.object({
  title:z.string().trim().min(10).max(100),
  usefulFor:sourcedText,
  steps:z.array(sourcedText).min(3).max(4),
  caveat:sourcedText,
});
export type QuickGuide = z.infer<typeof quickGuideSchema>;
export interface QuickGuideArtifact {
  id:string; inputKey:string; createdAt:string; title:string; keyword:string; markdown:string; preview:string;
  reply:string; manifest:string; status:'draft';
}
export function quickGuideInputs(p: Project) {
  return { repository:p.repository, scenes:p.scenes.map(s=>({narration:s.narration,evidence:s.evidence})), angle:p.creativeBrief?.angle, model:{provider:p.settings.provider,model:p.settings.model} };
}
