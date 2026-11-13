import { z } from 'zod';
import { publishedGuideUrlSchema } from './sprint';

export const instagramPostSchema = z.object({
  accountId: z.string().regex(/^\d+$/),
  exportId: z.string().min(1).max(100),
  caption: z.string().trim().max(2200),
  shareToFeed: z.boolean(),
  isAiGenerated: z.boolean(),
  scheduledAt: z.iso.datetime({ offset: true }).optional(),
  guideUrl: publishedGuideUrlSchema.optional(),
}).strict();
export type InstagramPostInput = z.infer<typeof instagramPostSchema>;
export type PostStatus = 'queued' | 'uploading' | 'processing' | 'publishing' | 'published' | 'failed' | 'uncertain' | 'cancelled';
export interface InstagramCommentRule { keyword: string; repoUrl: string; guideUrl: string; }
export interface InstagramReplyProgress { sent: number; confirmed: number; review: number; message: string; }
export interface InstagramLinkedReply { permalink: string; keyword: string; progress: InstagramReplyProgress; }
export interface InstagramPost {
  id: string; projectId: string; exportId: string; accountId: string;
  video: string; videoHash: string; caption: string; shareToFeed: boolean; isAiGenerated: boolean;
  scheduledAt: string; createdAt: string; updatedAt: string; status: PostStatus;
  message: string; containerId?: string; mediaId?: string; permalink?: string;
  publishedAt?: string; commentRule?: InstagramCommentRule;
  replyProgress?: InstagramReplyProgress;
}
export interface InstagramConnection {
  configured: boolean; accountId: string; username?: string; verified?: boolean; message: string;
  commentRepliesEnabled?: boolean;
  commentRepliesConfigured?: boolean;
}
