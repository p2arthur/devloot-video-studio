import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, rmSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Project } from '../../shared/types';
import { instagramFollowCta, wordCount } from '../../shared/script';

const state = vi.hoisted(() => ({ directory: '', ffprobe: vi.fn(async () => '3.0') }));
vi.mock('../../server/config', () => ({ artifacts: state.directory, config: { elevenKey: 'test-not-a-real-key', usdPer1k: 0.04, ffprobe: 'ffprobe', ollamaUrl: 'http://test.invalid', openrouterKey: 'test-not-a-real-key' } }));
vi.mock('../../server/process', () => ({ run: state.ffprobe }));
vi.mock('../../server/github-client', () => ({ github: vi.fn(async () => ({ stargazers_count: 12400, forks_count: 400, language: 'TypeScript', topics: ['blog'], created_at: '2020-01-01T00:00:00Z', pushed_at: '2026-11-07T00:00:00Z', private: false })) }));
state.directory = mkdtempSync(path.join(tmpdir(), 'devloot-provider-test-'));
const { generateVoice, generateScript } = await import('../../server/providers');
let counter = 0;
const spoken = 'Hello world. '.repeat(85).trim();
const fixture = (): Project => ({ id: `project-${counter++}`, scenes: [{ id: 'one', sectionId: 'intro', title: 'Hook', narration: spoken, evidence: 'Hello world.', motion: 'hold' }], settings: { provider: 'ollama', model: 'test', voiceId: 'test-voice', voiceModel: 'test-model', targetSeconds: 60 }, repository: { owner: 'test', stars: 5, importedAt: '2026-11-01T00:00:00Z', name: 'Fixture', description: 'Hello world.', license: null, sections: [{ id: 'intro', title: 'Intro', text: 'Hello world.', html: '<p>Hello world.</p>' }] } } as Project);
beforeEach(() => vi.unstubAllGlobals());
afterAll(() => { vi.unstubAllGlobals(); rmSync(state.directory, { recursive: true, force: true }); });
describe('provider contracts without paid API calls', () => {
  it('shows the permission required by ElevenLabs without exposing the API key', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ detail: { message: 'Missing text_to_speech permission for test-not-a-real-key' } }), { status: 401 })));
    await expect(generateVoice(fixture())).rejects.toThrow('Missing text_to_speech permission for [redacted]');
  });
  it('caches a speech response and never bills an unchanged retry', async () => {
    const chars = [...spoken];
    const alignment = { characters: chars, character_start_times_seconds: chars.map((_,i) => i / 5), character_end_times_seconds: chars.map((_,i) => (i+1) / 5) };
    const fetch = vi.fn(async () => new Response(JSON.stringify({ audio_base64: Buffer.from('synthetic audio for mocked ffprobe').toString('base64'), alignment, normalized_alignment: alignment })));
    vi.stubGlobal('fetch', fetch);
    const project = fixture();
    const first = await generateVoice(project);
    const second = await generateVoice(project);
    expect(first).toEqual(second);
    expect(first.captions[0].text).toBe('Hello world.');
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it('blocks an automatic repeat after an ambiguous speech timeout', async () => {
    const fetch = vi.fn(async () => { throw new Error('Request timed out'); });
    vi.stubGlobal('fetch', fetch);
    const project = fixture();
    await expect(generateVoice(project)).rejects.toThrow('timed out');
    await expect(generateVoice(project)).rejects.toThrow('unknown billing outcome');
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it('rejects hallucinated evidence without replacing the script', async () => {
    const project = fixture();
    const scenes = Array.from({ length: 5 }, () => ({ title: 'Made up', sectionId: 'intro', narration: 'This is used by a million teams.', evidenceId: 'made-up-source', motion: 'scroll' }));
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ message: { content: JSON.stringify({ commentKeyword: 'fixture', scenes }) } }))));
    await expect(generateScript(project)).rejects.toThrow('unknown evidenceId');
    expect(project.scenes[0].narration).toBe(spoken);
  });
});

const generated = (cta = true) => Array.from({ length: 5 }, (_, i) => ({
  title: `Scene ${i}`, sectionId: 'intro', motion: 'scroll', evidenceId: 'description',
  narration: 'Fixture has 12,400 stars. It turns notes into a personal blog. You can keep writing in your usual workspace and give readers a place to browse posts and leave comments.' + (i === 4 && cta ? ' Comment devloot down below to get the repo link.' : ''),
}));
it('loads the writing skills and current facts, accepts metadata evidence, and records its recipe', async () => {
  const project = fixture();
  const scenes = generated(); scenes[2].evidenceId = 'github:0';
  const request = vi.fn(async (_url: string, _options: RequestInit) => new Response(JSON.stringify({ message: { content: JSON.stringify({ commentKeyword: 'fixture', scenes }) } })));
  vi.stubGlobal('fetch', request);
  const result = await generateScript(project);
  expect(result.repository.stars).toBe(12400);
  expect(result.scenes.at(-1)?.narration).toBe(`${generated(false).at(-1)!.narration} ${instagramFollowCta}`);
  expect(result.commentKeyword).toBe('fixture');
  const body = JSON.parse(request.mock.calls[0][1]!.body as string);
  expect(body.messages.filter((m: any) => m.role === 'system')).toHaveLength(1);
  expect(JSON.stringify(JSON.parse(body.messages.at(-1).content).evidence)).toContain('12400');
  const folder = path.join(state.directory, project.id, 'scripts');
  const recipe = JSON.parse(readFileSync(path.join(folder, readdirSync(folder)[0]), 'utf8'));
  expect(recipe.skills).toHaveLength(3);
  expect(recipe.skills.every((skill: any) => /^[a-f0-9]{64}$/.test(skill.sha256))).toBe(true);
});
it('keeps the old script when the response is too short', async () => {
  for (const scenes of [generated().map(s => ({ ...s, narration: 'Too short.' }))]) {
    const project = fixture();
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ message: { content: JSON.stringify({ commentKeyword: 'fixture', scenes }) } }))));
    await expect(generateScript(project)).rejects.toThrow(/words|Comment devloot/);
    expect(project.scenes[0].narration).toBe(spoken);
  }
});
it('rejects an undersized manual script before a paid speech request', async () => {
  const project = fixture(); project.scenes[0].narration = 'Too short.';
  const request = vi.fn(); vi.stubGlobal('fetch', request);
  await expect(generateVoice(project)).rejects.toThrow('at least 143 words');
  expect(request).not.toHaveBeenCalled();
});

it('repairs an invalid draft once, without retrying transport failures', async () => {
  const project = fixture();
  const invalid = generated().map(s => ({ ...s, narration: 'Too short.' }));
  const request = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ message: { content: JSON.stringify({ commentKeyword: 'fixture', scenes: invalid }) } })))
    .mockResolvedValueOnce(new Response(JSON.stringify({ message: { content: JSON.stringify({ commentKeyword: 'fixture', scenes: generated() }) } })));
  vi.stubGlobal('fetch', request);
  await generateScript(project);
  expect(request).toHaveBeenCalledTimes(2);
  const broken = vi.fn(async () => { throw new Error('offline'); });
  vi.stubGlobal('fetch', broken);
  await expect(generateScript(fixture())).rejects.toThrow('offline');
  expect(broken).toHaveBeenCalledTimes(1);
});

it.each([
  '',
  'If this looks useful, comment devloot down below to get the repo link.',
  'Comment “DEVLOOT” down below to get the repo link!',
])('accepts a valid script with a missing or differently formatted CTA: %s', async ending => {
  const project = fixture();
  const scenes = generated(false);
  scenes.at(-1)!.narration += ` ${ending}`;
  const request = vi.fn(async () => new Response(JSON.stringify({ message: { content: JSON.stringify({ commentKeyword: 'fixture', scenes }) } })));
  vi.stubGlobal('fetch', request);
  const result = await generateScript(project);
  const closing = result.scenes.at(-1)!.narration;
  expect(closing.toLowerCase().endsWith(instagramFollowCta.toLowerCase())).toBe(true);
  expect(closing).not.toMatch(/\bcomment\b/i);
  if (ending.startsWith('If')) expect(closing).toContain('If this looks useful, follow');
  expect(request).toHaveBeenCalledTimes(2); // Draft and editorial pass; no CTA repair request.
});
it('counts the application-added CTA in the script length limit', async () => {
  const project = fixture();
  const scenes = generated(false);
  const count = scenes.map(s => s.narration).join(' ').trim().split(/\s+/).length;
  scenes.at(-1)!.narration += ' detail'.repeat(220 - count);
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ message: { content: JSON.stringify({ commentKeyword: 'fixture', scenes }) } }))));
  await expect(generateScript(project)).rejects.toThrow('Your existing scenes were kept');
  const folder = path.join(state.directory,project.id,'scripts');
  const draftLog = JSON.parse(readFileSync(path.join(folder,readdirSync(folder).sort()[0]),'utf8'));
  expect(draftLog.validationIssues.join(' ')).toContain(`${220 + wordCount(instagramFollowCta)} words`);
  expect(project.scenes[0].narration).toBe(spoken);
});


it.each([145,184,254,292])('completes a %i-word draft with constrained scene edits in the same call', async total => {
  const draft = generated(false);
  const bodyWords = total - 9;
  draft.forEach((scene,i)=> { scene.narration = ['Fixture',...Array.from({length:Math.floor(bodyWords / 5)+(i<bodyWords%5?1:0)-1},()=> 'detail')].join(' ')+'.'; });
  if(total===254) draft.at(-1)!.narration += ' Comment fixture down below to get the repo link.';
  const request=vi.fn(async (_url:string, options:RequestInit)=>{
    const body=JSON.parse(options.body as string);
    if(body.format.properties.narration){
      const task=JSON.parse(body.messages.at(-1).content).task;
      const target=Number(/aim for (\d+)/.exec(task)![1]);
      return new Response(JSON.stringify({message:{content:JSON.stringify({narration:['Fixture',...Array(target-1).fill('detail')].join(' ')+'.'})}}));
    }
    return new Response(JSON.stringify({message:{content:JSON.stringify({commentKeyword:'fixture',scenes:draft})}}));
  });
  vi.stubGlobal('fetch',request);const report=vi.fn();
  const result=await generateScript(fixture(),report);
  expect(request.mock.calls.length).toBeLessThanOrEqual(8);
  const words=result.scenes.map(s=>s.narration).join(' ').split(/\s+/).length;
  expect(words).toBeGreaterThanOrEqual(150);expect(words).toBeLessThanOrEqual(174);
  expect(result.scenes.at(-1)!.narration.split(instagramFollowCta)).toHaveLength(2);
  expect(result.scenes.map(s=>s.title)).toEqual(draft.map(s=>s.title));
  expect(result.scenes.every(s=>s.evidence==='Hello world.')).toBe(true);
  expect(report).toHaveBeenCalledWith(expect.stringContaining('Refining scene'));
  expect(JSON.parse(request.mock.calls[1][1].body as string).format.properties.narration.pattern).toBeTruthy();
});

it('keeps a validated draft if all editorial rewrites fail validation', async () => {
  const project = fixture();
  let calls=0;
  const request=vi.fn(async()=>new Response(JSON.stringify({message:{content:JSON.stringify({commentKeyword:'fixture',scenes:++calls===1 ? generated(false) : generated(false).map(s=>({...s,narration:'Too short.'}))})}})));
  vi.stubGlobal('fetch',request);
  const result=await generateScript(project);
  expect(request).toHaveBeenCalledTimes(4);
  expect(result.scenes[0].narration).toBe(generated(false)[0].narration);
});

it('bounds failed repairs and leaves existing scenes untouched', async () => {
  const project=fixture();const original=structuredClone(project.scenes);
  const request=vi.fn(async()=>new Response(JSON.stringify({message:{content:'{}'}})));
  vi.stubGlobal('fetch',request);
  await expect(generateScript(project)).rejects.toThrow('Your existing scenes were kept');
  expect(request).toHaveBeenCalledTimes(4);
  expect(project.scenes).toEqual(original);
});

it('uses the sprint opening and its selected CTA without appending the default link request', async () => {
  const project = fixture();
  const hook = { line: 'Inspect this useful workflow.', headline: 'A USEFUL WORKFLOW', visual: 'Record a real demo.' };
  project.creativeBrief = { sprintId: 'sprint-1', episodeId: 's1-01', angle: 'A useful scenario', format: 'result', hooks: [hook,hook,hook], selectedHook: 0, cta: 'Save this for your next project.', caption: 'Fixture', proof: 'Record a demo', caveat: 'Documentation only', plannedAt: '2026-11-11T09:00:00-07:00' };
  const scenes = generated(false);
  scenes[0].narration = hook.line + ' ' + scenes[0].narration;
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ message: { content: JSON.stringify({ commentKeyword:'fixture', scenes }) } }))));
  const result = await generateScript(project);
  expect(result.scenes[0].narration.startsWith(hook.line)).toBe(true);
  expect(result.scenes.at(-1)!.narration.endsWith(project.creativeBrief.cta)).toBe(true);
  expect(result.scenes.map(s => s.narration).join(' ')).not.toContain('down below');
});
