import { z } from 'zod';
import type { Project } from './types';

export const blogArticleSchema = z.object({
  title: z.string().trim().min(15).max(100),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100),
  metaTitle: z.string().trim().min(15).max(70),
  metaDescription: z.string().trim().min(80).max(170),
  excerpt: z.string().trim().min(50).max(300),
  primaryKeyword: z.string().trim().min(3).max(100),
  searchIntent: z.string().trim().min(20).max(350),
  introduction: z.string().trim().min(100).max(2200),
  sections: z.array(z.object({
    heading: z.string().trim().min(5).max(120),
    purpose: z.enum(['workflow', 'architecture', 'setup', 'tradeoffs', 'contributing', 'next-step']),
    markdown: z.string().trim().min(150).max(6000),
    sourceIds: z.array(z.string()).min(1).max(8),
  })).min(5).max(9),
});
export type BlogArticle = z.infer<typeof blogArticleSchema>;
export interface BlogSource { id: string; title: string; url: string; text: string; retrievedAt: string; commit?: string; }
export interface BlogResearch { sources: BlogSource[]; warnings: string[]; collectedAt: string; }
export interface BlogArtifact {
  id: string; inputKey: string; createdAt: string; title: string; slug: string; wordCount: number;
  model: string; status: 'draft'; markdown: string; html: string; preview: string; ghost: string; manifest: string;
  warnings: string[];
}
// Only editorial inputs participate: a music change must not invalidate the article or vice versa.
export function blogInputs(p: Project) {
  return { repository: p.repository, scenes: p.scenes.map(s => ({ title: s.title, narration: s.narration, evidence: s.evidence })), angle: p.creativeBrief?.angle, model: { provider: p.settings.provider, model: p.settings.model } };
}
export const blogWordCount = (a: BlogArticle) => [a.introduction, ...a.sections.map(s => s.markdown)].join(' ').split(/\s+/).filter(Boolean).length;
