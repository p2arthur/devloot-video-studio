import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import type { CreativeSnapshot } from '../shared/tiktok';
import { creativeBriefSchema } from '../shared/sprint';
import type { ExportArtifact } from '../shared/types';
export async function artifactPath(root: string, relative: string) {
  const base = await realpath(root);
  const file = await realpath(path.resolve(base, relative));
  const suffix = path.relative(base, file);
  if (suffix.startsWith('..') || path.isAbsolute(suffix)) throw new Error('Select a file inside the studio artifact directory.');
  return file;
}
export async function videoFile(root: string, relative: string) {
  const file = await artifactPath(root, relative);
  const info = await stat(file);
  if (!file.endsWith('.mp4') || !info.isFile() || !info.size || info.size > 4_000_000_000) throw new Error('Choose a non-empty studio MP4 up to 4 GB.');
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return { file, size: info.size, hash: hash.digest('hex') };
}
const recipeSchema = z.object({
  creativeBrief: creativeBriefSchema.optional(), visuals: z.record(z.string(), z.unknown()).optional(),
  version: z.number(), mode: z.literal('final'), inputHash: z.string(),
  scenes: z.array(z.object({ narration: z.string() })).min(1),
  settings: z.object({ provider: z.string(), model: z.string(), voiceId: z.string(), voiceModel: z.string(), brand: z.string() }),
  music: z.object({ applied: z.boolean(), asset: z.object({ name: z.string() }).nullable().optional(), settings: z.object({ volumeDb: z.number() }).optional() }).optional(),
  output: z.object({ duration: z.number().positive() }),
});
export async function creativeSnapshot(root: string, artifact: ExportArtifact): Promise<CreativeSnapshot> {
  const recipe = recipeSchema.parse(JSON.parse(await readFile(await artifactPath(root, artifact.manifest), 'utf8')));
  if (recipe.inputHash !== artifact.inputHash) throw new Error('Export recipe does not match the selected video. Render it again.');
  const narration = recipe.scenes.map(s => s.narration.trim()).join('\n\n');
  return {
    ...(recipe.creativeBrief ? { format: recipe.creativeBrief.format, openingHeadline: recipe.creativeBrief.hooks[recipe.creativeBrief.selectedHook].headline, visualCount: Object.keys(recipe.visuals || {}).length, sprintEpisodeId: recipe.creativeBrief.episodeId, cta: recipe.creativeBrief.cta } : {}),
    duration: recipe.output.duration, inputHash: recipe.inputHash, narration, hook: recipe.scenes[0].narration.slice(0, 300), words: narration.split(/\s+/).filter(Boolean).length,
    scriptProvider: recipe.settings.provider, scriptModel: recipe.settings.model, voiceId: recipe.settings.voiceId, voiceModel: recipe.settings.voiceModel,
    music: recipe.music?.applied ? recipe.music.asset?.name || 'Unknown track' : 'No music', musicDb: recipe.music?.applied ? recipe.music.settings?.volumeDb ?? null : null,
    brand: recipe.settings.brand, recipeVersion: recipe.version,
  };
}
