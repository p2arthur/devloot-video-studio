// Actual media integration: demo upload, headline, final freeze and preview, no paid calls.
import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import type { Project } from '../shared/types';
import seed from '../server/sprint-seed.json';
import { episodeBrief } from '../shared/sprint';

const temporary = await mkdtemp(path.join(tmpdir(), 'sprint-render-'));
process.env.DATA_DIR = temporary;
const { config, artifacts } = await import('../server/config');
const { run } = await import('../server/process');
const { renderProject } = await import('../server/render');
const { importVisual } = await import('../server/visuals');
const { voiceKey, inputHash } = await import('../server/timeline');
try {
  await mkdir(artifacts, { recursive:true });
  const p: Project = { id:'sprint-fixture',title:'Synthetic fixture',createdAt:'',updatedAt:'',revision:0,scriptOrigin:'Synthetic fixture',captures:{},exports:[],creativeBrief:episodeBrief(seed.episodes[0]),settings:{provider:'manual',model:'',voiceId:'fixture',voiceModel:'fixture',targetSeconds:55,brand:'',accent:'#d8f36a',music:{enabled:false,volumeDb:-18,ducking:true}},repository:{owner:'fixture',name:'fixture',url:'https://github.com/fixture/fixture',description:'Synthetic fixture',stars:0,license:null,commit:'fixture',importedAt:'',readmePath:'README.md',warnings:[],sections:[{id:'one',title:'Fixture',text:'Synthetic source',html:'<h1>Synthetic source</h1>'}]},scenes:[{id:'one',sectionId:'one',title:'Opening',narration:'A synthetic demo upload test.',evidence:'Synthetic source',motion:'hold'}] };
  const before = inputHash(p), voice = voiceKey(p);
  const clip = path.join(temporary,'clip.mp4');
  await run(config.ffmpeg,['-v','error','-y','-f','lavfi','-i','color=c=blue:s=640x360:d=1','-c:v','libx264','-pix_fmt','yuv420p',clip]);
  p.visuals = { one:await importVisual(p.id,'sample.mp4','Synthetic blue test clip; not a repository demo.',await readFile(clip)) };
  assert.notEqual(inputHash(p),before);
  assert.equal(voiceKey(p),voice,'visuals must preserve the speech cache');
  const result = await renderProject(p,'draft',()=>{});
  const preview = path.join(artifacts,result.openingPreview!);
  const probe = JSON.parse(await run(config.ffprobe,['-v','error','-show_format','-show_streams','-of','json',preview]));
  assert.ok(Math.abs(Number(probe.format.duration)-8)<0.2);
  assert.equal(probe.streams[0].width,1080); assert.equal(probe.streams[0].height,1920);
  const manifest = JSON.parse(await readFile(path.join(artifacts,result.manifest),'utf8'));
  assert.equal(manifest.visuals.one.sourceNote,p.visuals.one.sourceNote);
  assert.equal(manifest.repoOpening.imageUrl, null, 'an image-free README falls back to the repository header');
  const pixels = async (second:number, crop:string) => run(config.ffmpeg,['-v','error','-ss',String(second),'-i',path.join(artifacts,result.video),'-frames:v','1','-vf',`crop=${crop}`,'-f','md5','-']);
  const blueChroma = async (frame:number) => {
    const stats = await run(config.ffmpeg,['-v','error','-i',path.join(artifacts,result.video),'-vf',
      `select=eq(n\\,${frame}),crop=32:32:130:940,signalstats,metadata=mode=print:key=lavfi.signalstats.UAVG:file=-`,'-frames:v','1','-f','null','-']);
    return Number(stats.match(/lavfi\.signalstats\.UAVG=([\d.]+)/)?.[1]);
  };
  assert.ok(await blueChroma(0) < 155 && await blueChroma(23) < 155, 'the repository header holds for the first 24 frames');
  assert.ok(await blueChroma(24) > 200, 'the blue demo takes over on the next frame');
  const headline = '810:240:72:210';
  assert.notEqual(await pixels(1, headline),await pixels(4, headline),'headline must appear after the header and disappear after three seconds');
  assert.equal(await pixels(4, headline),await pixels(50, headline),'short clips must hold their final frame');
  console.log('PASS: repository opener, demo upload, headline timing, frozen tail, eight-second preview, and speech cache preservation. No paid calls.');
} finally { await rm(temporary,{recursive:true,force:true}); }
