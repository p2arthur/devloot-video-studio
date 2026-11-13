import { afterAll, beforeEach, expect, it, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Project } from '../../shared/types';
import { musicLibrary, fallbackMusicId } from '../../shared/music-library';
const state = vi.hoisted(() => ({ directory: '', imported: vi.fn(), key: 'test-key' }));
vi.mock('../../server/config', () => ({ get artifacts() { return state.directory; }, config: { get jevKey() { return state.key; }, jevModel: 'typesafe/jev-1.13' } }));
vi.mock('../../server/music-library', () => ({ availableMusicTracks: async () => musicLibrary }));
vi.mock('../../server/music', () => ({ importLibraryMusic: state.imported }));
const { acceptedMusicChoice, selectMusicForVideo } = await import('../../server/music-selection');
state.directory = mkdtempSync(path.join(tmpdir(), 'devloot-music-selection-'));
let number = 0;
const fixture = () => ({ id: `p${number++}`, settings: { music: { enabled: true, selection: 'auto', volumeDb: -18, ducking: true } }, repository: { name: 'nobelium', description: 'A Notion blog' }, scenes: [{ narration: 'Write and publish a personal blog in Notion.' }] } as Project);
const autoTracks = musicLibrary.filter(t=>t.autoEligible);
const answer = (choice = 'upbeat-technology') => ({ choice, confidence: .85, probabilities: Object.fromEntries(autoTracks.map(t => [t.id,t.id === choice ? .8 : .2/(autoTracks.length-1)])) });
beforeEach(() => { vi.unstubAllGlobals(); state.key = 'test-key'; state.imported.mockReset().mockImplementation(async (_id,id) => ({ name:id,libraryId:id,audio:'music.m4a',source:'source.mp3',hash:id,duration:100 })); });
afterAll(() => { vi.unstubAllGlobals(); rmSync(state.directory,{recursive:true,force:true}); });
it('only accepts coherent choices from the curated catalog', () => {
  expect(acceptedMusicChoice(answer(),autoTracks)?.id).toBe('upbeat-technology');
  expect(acceptedMusicChoice(answer('invented-track'),autoTracks)).toBeUndefined();
  expect(acceptedMusicChoice({...answer(),confidence:.2},autoTracks)).toBeUndefined();
  expect(acceptedMusicChoice({...answer(),probabilities:{'upbeat-technology':.8}},autoTracks)).toBeUndefined();
});
it('selects a track, preserves mix levels, caches the decision, and reevaluates changed narration', async () => {
  const request=vi.fn(async () => new Response(JSON.stringify({model:'typesafe/jev-1.13-pinned',answers:{soundtrack:answer()}})));
  vi.stubGlobal('fetch',request);const p=fixture();
  await selectMusicForVideo(p);expect(p.music?.libraryId).toBe('upbeat-technology');expect(p.settings.music?.volumeDb).toBe(-18);expect(p.music?.decision?.method).toBe('jev');
  const key=p.music?.decision?.key;await selectMusicForVideo(p);expect(request).toHaveBeenCalledTimes(1);
  p.scenes[0].narration='Explore a database developer tool.';await selectMusicForVideo(p);expect(request).toHaveBeenCalledTimes(2);expect(p.music?.decision?.key).not.toBe(key);
});
it.each(['manual','muted'])('preserves %s choices without a request or import', async mode => {
  const p=fixture();if(mode==='manual')p.settings.music!.selection='manual';else p.settings.music!.enabled=false;
  const request=vi.fn();vi.stubGlobal('fetch',request);await selectMusicForVideo(p);expect(request).not.toHaveBeenCalled();expect(state.imported).not.toHaveBeenCalled();
});
it('uses an explicit upbeat fallback on provider failure and avoids retry loops',async()=>{
  const request=vi.fn(async()=>new Response('{}',{status:402}));vi.stubGlobal('fetch',request);const p=fixture();await selectMusicForVideo(p);expect(p.music?.libraryId).toBe(fallbackMusicId);expect(p.music?.decision?.reason).toContain('402');await selectMusicForVideo(p);expect(request).toHaveBeenCalledTimes(1);
});
it('works without a JEV key and does not replace it with a random track',async()=>{
  state.key='';const request=vi.fn();vi.stubGlobal('fetch',request);const p=fixture();await selectMusicForVideo(p);expect(p.music?.libraryId).toBe(fallbackMusicId);expect(p.music?.decision?.method).toBe('fallback');expect(request).not.toHaveBeenCalled();
});

it('accepts a moderate preference but falls back for a near tie', () => {
  const probabilities = {'upbeat-technology':.55,'funk-me-up':.3,'upbeat-corporate':.15};
  expect(acceptedMusicChoice({choice:'upbeat-technology',confidence:.39,probabilities},autoTracks)?.id).toBe('upbeat-technology');
  expect(acceptedMusicChoice({choice:'upbeat-technology',confidence:.39,probabilities:{'upbeat-technology':.45,'funk-me-up':.41,'upbeat-corporate':.14}},autoTracks)).toBeUndefined();
});
it('excludes calming tracks from JEV input and invalidates old calm decisions',async()=>{
 const request=vi.fn(async(_url: string,_options: RequestInit)=>new Response(JSON.stringify({model:'jev',answers:{soundtrack:answer()}})));vi.stubGlobal('fetch',request);
 const p=fixture();p.music={libraryId:'ambient-background',decision:{key:'old-quiet-rubric',method:'jev',selectedAt:new Date().toISOString(),reason:'Old calm preference'}} as any;
 await selectMusicForVideo(p);const body=JSON.parse(request.mock.calls[0][1]!.body as string);
 expect(body.state.tracks.map((t:any)=>t.id)).toEqual(autoTracks.map(t=>t.id));expect(body.state.tracks).toHaveLength(3);expect(p.music?.libraryId).toBe('upbeat-technology');
});
