import { remixExistingVideo } from './remix';
import { selectMusicForVideo } from './music-selection';
import { captureSections, repositoryOpening } from './capture-sources';
import { chromium, type Page } from 'playwright';
import { mkdir, readFile, writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { artifacts, config, root } from './config';
import { githubReadmeHtml } from './github-client';
import { allowedImage } from './repository';
import { captionsFromAlignment, captionHighlightFrames, readableCaptions, draftTimeline, hash, inputHash, subtitles, voiceKey } from './timeline';
import { planCamera, cameraExpression, type CaptureGeometry } from './camera';
import { run } from './process';
import type { Project, ExportArtifact } from '../shared/types';
import { defaultMusicSettings } from '../shared/music';
import { ensureDefaultMusic, musicMixFilter } from './music';
import { endsWithFollowCta, followBanner, minimumVideoSeconds } from '../shared/script';
import { videoFrame, videoFrameSvg } from '../shared/video-frame';

export const escapeHtml = (text: string) => text.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const repositoryOpeningSeconds = 1.5;

async function fontCss() {
  const [body, caption] = await Promise.all([
    readFile(path.join(root, 'node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff2')),
    readFile(path.join(root, 'node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff2')),
  ]);
  return `@font-face{font-family:Plex;src:url(data:font/woff2;base64,${body.toString('base64')})} @font-face{font-family:Caption;src:url(data:font/woff2;base64,${caption.toString('base64')});font-weight:700}`;
}

async function captureRepositoryOpening(page: Page, repository: Project['repository'], fonts: string, destination: string) {
  const { owner, name, description, license, readme } = repositoryOpening(repository);
  const [summary] = new Intl.Segmenter('en', { granularity: 'sentence' }).segment(description.trim());
  const nameSize = name.length > 52 ? 52 : name.length > 28 ? 66 : 88;
  await page.setContent(`<!doctype html><style>${fonts}
    *{box-sizing:border-box}
    html,body{margin:0;background:#0d1117;color:#e6edf3;font-family:Plex,sans-serif}
    main{position:absolute;top:45%;left:78px;right:78px;transform:translateY(-50%);overflow-wrap:anywhere}
    header{padding:0 14px 32px}
    .owner{display:flex;align-items:center;gap:14px;color:#9da7b3;font-size:34px}
    svg{width:34px;height:34px;flex:none}
    h1,p{margin:0;max-width:100%}
    h1{margin-top:10px;font:700 ${nameSize}px/1.08 Caption,sans-serif;color:#79b8ff}
    p{margin-top:16px;font-size:38px;line-height:1.3;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
    section{background:#0d1117;border:2px solid #30363d;border-radius:18px;overflow:hidden}
    nav{display:flex;align-items:center;gap:36px;padding:0 28px;background:#161b22;border-bottom:2px solid #30363d;font:700 29px Caption,sans-serif;color:#a9b2bd}
    nav span:first-child{padding:19px 0 15px;border-bottom:4px solid #f78166;color:#e6edf3}
    .banner{padding:28px}
    img{display:block;width:100%;height:auto;max-height:455px;object-fit:contain;border-radius:8px}
    .brand{display:flex;align-items:center;justify-content:space-between;gap:24px;min-height:160px;padding:28px 32px;border:2px solid #30363d;border-radius:10px;background:#161b22}
    .brand b{font:700 62px/1 Caption,sans-serif}.brand i{font-style:normal;color:#d8f36a}
    .brand small{color:#a9b2bd;font:700 24px Caption,sans-serif;letter-spacing:.06em;text-align:right}
  </style><main>
    <header><div class="owner"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.25"><path d="M3 11.5V3a1.5 1.5 0 0 1 1.5-1.5h8v10h-8A1.5 1.5 0 0 0 3 13a1.5 1.5 0 0 0 1.5 1.5H13M6 4h4M6 6.5h4"/></svg>${escapeHtml(owner)} /</div>
      <h1>${escapeHtml(name)}</h1>${summary ? `<p>${escapeHtml(summary.segment.trim())}</p>` : ''}
    </header>
    <section><nav><span>README</span>${license ? `<span>${escapeHtml(license)} license</span>` : ''}</nav>
      <div class="banner"><div class="brand"><b>devloot<i>.</i></b><small>GITHUB FINDS</small></div></div>
    </section>
  </main>`, { waitUntil: 'domcontentloaded' });
  // Parse stored and fetched README markup in an inert template.
  const readImages = (html: string) => page.evaluate(markup => {
    const template = document.createElement('template');
    template.innerHTML = markup;
    return [...template.content.querySelectorAll<HTMLImageElement>('img')].slice(0, 16).map(img => ({
      url: img.getAttribute('src') || '', alt: img.alt, original: img.getAttribute('data-canonical-src') || '',
    }));
  }, html);
  const candidates = await readImages(readme);
  const isArtwork = ({ url, alt, original }: typeof candidates[number]) =>
    !/shields\.io|\/badge(?:s)?[./?]|\bbadge\b/i.test(`${url} ${original} ${alt}`);
  // Old imports retained the alt text but stripped off-site URLs. GitHub can
  // resolve those images at the saved commit without contacting the host directly.
  const needsProxy = (image: typeof candidates[number]) => !image.url && isArtwork(image);
  const isProxyArtwork = (image: typeof candidates[number]) =>
    image.url.startsWith('https://camo.githubusercontent.com/') && isArtwork(image);
  const missing = candidates.some(needsProxy);
  const proxies = missing ? await githubReadmeHtml(owner, name, repository.commit)
    .then(readImages)
    .catch(() => []) : [];
  const images = candidates.map((candidate, index) => {
    if (!needsProxy(candidate)) return candidate;
    if (candidate.alt === 'External image omitted') {
      const image = proxies[index];
      return image && !image.alt && isProxyArtwork(image) ? image : candidate;
    }
    return proxies.find(image => image.alt === candidate.alt && isProxyArtwork(image)) || candidate;
  }).filter(image => allowedImage(image.url) && isArtwork(image)).slice(0, 6);
  const imageUrl = await page.evaluate(async sources => {
    const attempts = sources.map(({ url, alt }) => {
      const image = new Image();
      image.alt = alt;
      image.src = url;
      return { url, image, loaded: image.decode().catch(() => {}) };
    });
    let timeout: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([Promise.all(attempts.map(a => a.loaded)), new Promise<void>(resolve => {
      timeout = setTimeout(resolve, 3500);
    })]);
    clearTimeout(timeout);
    await document.fonts.ready;
    const selected = attempts.find(({ image }) => image.complete && image.naturalWidth >= 200 && image.naturalHeight >= 100 && image.naturalWidth / image.naturalHeight <= 6);
    if (!selected) return null;
    document.querySelector('.banner')!.replaceChildren(selected.image);
    return selected.url;
  }, images);
  await page.screenshot({ path: destination, timeout: 30000 });
  return { imageUrl, seconds: repositoryOpeningSeconds, file: path.basename(destination) };
}

export async function captureProject(p: Project, progress: (value: number, message: string) => void) {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1, colorScheme: 'dark' });
    await page.route('**/*', route => allowedImage(route.request().url()) && route.request().resourceType() === 'image' ? route.continue() : route.abort());
    const fonts = await fontCss();
    const ids = [...new Set(p.scenes.map(s => s.sectionId))];
    for (const [index, id] of ids.entries()) {
      const section = p.repository.sections.find(s => s.id === id)!;
      const views = captureSections(p.repository, id);
      const html = views.map(s => `<section data-section="${escapeHtml(s.id)}">${s.html}</section>`).join('');
      const key = hash({ html, commit: p.repository.commit, template: 9 });
      const relative = `${p.id}/captures/${key}.png`;
      const destination = path.join(artifacts, relative);
      try { await access(destination); await access(`${destination}.json`); p.captures[id] = relative; continue; } catch { /* capture */ }
      progress(10 + Math.round(index / ids.length * 30), `Capturing ${section.title}`);
      await page.setViewportSize({ width: 1080, height: 1920 });
      await page.setContent(`<!doctype html><html><head><style>${fonts}
        *{box-sizing:border-box}html,body{margin:0;background:#0d1117;color:#e6edf3;font-family:Plex,sans-serif;font-size:32px;line-height:1.55}body{min-height:1920px;padding:0 64px 180px}.repo{font-size:25px;color:#9da7b3;border-bottom:1px solid #30363d;padding:38px 0;margin-bottom:42px;overflow-wrap:anywhere}.repo b{color:#e6edf3}h1{font-size:64px;line-height:1.15}h2{font-size:48px;line-height:1.25;border-bottom:1px solid #30363d;padding-bottom:22px}h3{font-size:36px}a{color:#79b8ff;text-decoration:none}img:not([src]){display:none}img{max-width:100%;max-height:720px;object-fit:contain;height:auto}pre{background:#161b22;border-radius:12px;padding:28px;white-space:pre-wrap;overflow-wrap:anywhere;font-size:25px}code{background:#161b22}table{border-collapse:collapse;width:100%;font-size:25px;table-layout:fixed}td,th{border:1px solid #30363d;padding:14px;overflow-wrap:anywhere}blockquote{border-left:5px solid #30363d;padding-left:25px;color:#a9b2bd}p,li{overflow-wrap:anywhere}ul,ol{padding-left:38px}hr{border:0;border-top:1px solid #30363d}details{display:block}summary{font-weight:bold}.focused-source{font-size:44px;line-height:1.6}.focused-source h2{font-size:64px}.context-source{font-size:40px;line-height:1.5}
        </style></head><body><div class="repo">${escapeHtml(p.repository.owner)} / <b>${escapeHtml(p.repository.name)}</b> <span style="float:right">${section.kind && section.kind !== 'readme' ? 'GITHUB SNAPSHOT' : 'README'}</span></div><article class="${section.kind && section.kind !== 'readme' ? 'context-source' : 'focused-source'}">${html}</article></body></html>`, { waitUntil: 'load', timeout: 30000 });
      await page.evaluate(async () => { await document.fonts.ready; document.querySelectorAll('details').forEach(detail => { detail.open = true; }); await Promise.all([...document.images].map(img => img.decode().catch(() => { img.style.display = 'none'; }))); });
      const height = await page.evaluate(() => Math.min(6000, Math.max(1920, document.documentElement.scrollHeight)));
      await mkdir(path.dirname(destination), { recursive: true });
      // Explicit viewport sizing avoids browser-version-specific clipping at 1920px.
      await page.setViewportSize({ width: 1080, height });
      await page.screenshot({ path: destination, clip: { x: 0, y: 0, width: 1080, height }, animations: 'disabled', timeout: 30000 });
      const sections = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll<HTMLElement>('[data-section]')].map(el => [el.dataset.section!, Math.round(el.getBoundingClientRect().top)])));
      const focusBottom = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll<HTMLElement>('[data-section]')].map(el => [el.dataset.section!, Math.round(el.getBoundingClientRect().bottom)])));
      // The opening shot includes the project header instead of immediately scrolling it away.
      sections[id] = 0;
      await writeFile(`${destination}.json`, JSON.stringify({ height, sections, focusBottom } satisfies CaptureGeometry));
      p.captures[id] = relative;
    }
    return p;
  } finally { await browser.close(); }
}

export async function renderProject(p: Project, mode: 'draft' | 'final', progress: (value: number, message: string) => void): Promise<ExportArtifact> {
  if (mode === 'final') {
    if (!p.voice || p.voice.key !== voiceKey(p)) throw new Error('Generate narration for the current script and voice settings before making a final export.');
    if (!Number.isFinite(p.voice.duration) || p.voice.duration < minimumVideoSeconds) throw new Error(`Narration is ${p.voice.duration.toFixed(1)} seconds; final videos need at least ${minimumVideoSeconds}. Expand the script with another supported use case and generate narration again. Existing audio is cached; no automatic paid retry was made.`);
    await ensureDefaultMusic(p);
    await selectMusicForVideo(p);
  }
  const fingerprint = inputHash(p);
  const cached = p.exports.find(e => e.mode === mode && e.inputHash === fingerprint);
  if (cached) { try { await access(path.join(artifacts, cached.video)); return cached; } catch { /* export removed */ } }
  if (mode === 'final' && (!p.voice || p.voice.key !== voiceKey(p))) throw new Error('Generate narration for the current script and voice settings before making a final export.');
  if (mode === 'final') { const remixed = await remixExistingVideo(p, progress); if (remixed) return remixed; }
  await captureProject(p, progress);
  const id = randomUUID();
  const relative = `${p.id}/exports/${id}`;
  const dir = path.join(artifacts, relative);
  await mkdir(dir, { recursive: true });
  const duration = mode === 'final' ? p.voice!.duration : Math.max(minimumVideoSeconds, p.settings.targetSeconds);
  const timeline = mode === 'final' ? { ...p.voice!, captions: readableCaptions(p.voice!.captions, duration) } : draftTimeline(p.scenes, duration);
  if (mode === 'final') {
    // Re-typeset cached narration with current cue rules without another paid request.
    try {
      const response = JSON.parse(await readFile(path.join(artifacts, p.id, 'voice', p.voice!.key, 'response.json'), 'utf8'));
      const alignment = response.normalized_alignment || response.alignment;
      if (alignment) timeline.captions = readableCaptions(captionsFromAlignment(alignment), duration);
    } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
  }
  // Round boundaries once so scene assembly has no cumulative frame drift.
  const fps = 30;
  // Validate legacy cached narration before spending time rendering its picture.
  const highlights = timeline.captions.map(cue => captionHighlightFrames(cue, fps));
  const finalFrames = Math.ceil(duration * fps);
  const followStart = endsWithFollowCta(p.scenes.at(-1)?.narration ?? '')
    ? Math.max(0, finalFrames - Math.round(followBanner.seconds * fps)) / fps : undefined;
  const geometry: Record<string, CaptureGeometry> = {};
  for (const source of new Set(Object.values(p.captures))) geometry[source] = JSON.parse(await readFile(path.join(artifacts, `${source}.json`), 'utf8').catch(() => '{"height":1920,"sections":{}}'));
  const camera = planCamera(p.scenes, timeline.timings, p.captures, geometry, duration, fps);
  const transition = 0.3;
  for (const [i, shot] of camera.entries()) {
    progress(42 + Math.round(i / camera.length * 20), `Rendering shot ${i + 1} of ${camera.length}`);
    const movement = cameraExpression(shot, fps).replace(/,/g, '\\,');
    const tail = i < camera.length - 1 ? `,tpad=stop_mode=clone:stop_duration=${transition}` : '';
    const frames = shot.frames + (tail ? Math.round(transition * fps) : 0);
    const visual = p.visuals?.[p.scenes[i].id];
    if (visual) {
      if (!visual.file.startsWith(`${p.id}/visuals/`) || visual.file.includes('..')) throw new Error('Invalid scene visual path. Upload it again.');
      await run(config.ffmpeg, ['-hide_banner','-loglevel','error','-y','-i',path.join(artifacts, visual.file),'-an','-vf',`fps=30,tpad=stop_mode=clone:stop_duration=${frames / fps},trim=end_frame=${frames},setpts=PTS-STARTPTS,setsar=1`,'-frames:v',String(frames),'-c:v','libx264','-preset','ultrafast','-crf','20','-pix_fmt','yuv420p','-threads','2',`shot-${i}.mp4`], dir);
    } else {
    await run(config.ffmpeg, ['-hide_banner','-loglevel','error','-y','-loop','1','-framerate',String(fps),'-i',path.join(artifacts, shot.source),'-vf',`crop=1080:1920:0:${movement},trim=end_frame=${shot.frames},setsar=1${tail}`,'-frames:v',String(frames),'-c:v','libx264','-preset','ultrafast','-crf','20','-pix_fmt','yuv420p','-threads','2',`shot-${i}.mp4`], dir);
    }
  }
  if (camera.length === 1) await run(config.ffmpeg, ['-hide_banner','-loglevel','error','-y','-i','shot-0.mp4','-c','copy','picture.mp4'], dir);
  else {
    const filters = camera.map((_, i) => `[${i}:v]settb=AVTB,setpts=PTS-STARTPTS[v${i}]`);
    let boundary = 0;
    for (let i = 1; i < camera.length; i++) {
      boundary += camera[i - 1].frames / fps;
      filters.push(`[${i === 1 ? 'v0' : `mix${i - 1}`}][v${i}]xfade=transition=fade:duration=${transition}:offset=${boundary.toFixed(6)}[mix${i}]`);
    }
    await run(config.ffmpeg, ['-hide_banner','-loglevel','error','-y',...camera.flatMap((_, i) => ['-i', `shot-${i}.mp4`]),'-filter_complex_threads','1','-filter_complex',filters.join(';'),'-map',`[mix${camera.length - 1}]`,'-frames:v',String(finalFrames),'-r',String(fps),'-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p','-threads','2','picture.mp4'], dir);
  }
  progress(65, 'Typesetting synchronized captions');
  const browser = await chromium.launch({ headless: true });
  const frames: { file: string; duration: number }[] = [];
  let repoOpening;
  try {
    const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
    await page.route('**/*', route => allowedImage(route.request().url()) && route.request().resourceType() === 'image' ? route.continue() : route.abort());
    await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block}</style>${videoFrameSvg}`);
    await page.screenshot({ path: path.join(dir, 'frame.png'), omitBackground: true });
    const fonts = await fontCss();
    repoOpening = await captureRepositoryOpening(page, p.repository, fonts, path.join(dir, 'repo-opening.png'));
    const headline = p.settings.openingHeadline === false ? undefined : p.creativeBrief?.hooks[p.creativeBrief.selectedHook]?.headline;
    await page.setContent(`<style>${fonts}*{box-sizing:border-box}html,body{margin:0;background:transparent;width:1080px;height:1920px}.headline{position:absolute;top:210px;left:72px;width:810px;padding:28px 32px;background:#0b1015f5;border-left:8px solid ${p.settings.accent};color:white;font:700 64px/1.12 Caption,sans-serif;overflow-wrap:anywhere}</style>${headline ? `<div class="headline">${escapeHtml(headline)}</div>` : ''}`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(dir, 'opening.png'), omitBackground: true });
    if (followStart !== undefined) {
      await page.setContent(`<!doctype html><style>${fonts}
        *{box-sizing:border-box}body{margin:0;width:1080px;height:1920px;display:grid;align-items:center;padding:0 90px 116px;background:#0b1015;color:#f9faf2;font-family:Caption,sans-serif}
        main{border-top:8px solid #d8f36a;background:#171e24;padding:65px 52px 76px}b{display:block;font-size:55px;letter-spacing:-2px;margin-bottom:88px}i{font-style:normal;color:#d8f36a}h1{font-size:90px;line-height:1;letter-spacing:-4px;margin:0}p{color:#d8f36a;margin:24px 0 0;font-size:63px;line-height:1.06;letter-spacing:-2px}
        </style><main><b>devloot<i>.</i></b><h1>${escapeHtml(followBanner.title)}</h1><p>${escapeHtml(followBanner.subtitle)}</p></main>`);
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: path.join(dir, 'follow.png') });
    }
    await page.setViewportSize({ width: 1080, height: 420 });
    const header = `<style>${fonts}*{box-sizing:border-box}html,body{margin:0;background:transparent;width:1080px;height:420px}body{display:flex;align-items:center;justify-content:center;padding:0 108px 60px 72px}.caption{font-family:Caption,sans-serif;font-weight:700;text-align:center;font-size:80px;line-height:1.15;color:#fff;text-transform:uppercase;background:rgba(7,11,16,.96);border:1px solid #ffffff24;border-radius:16px;padding:22px 30px;width:900px;max-width:100%;overflow-wrap:anywhere;box-shadow:0 4px 18px #0005}.caption:empty,.brand:empty{display:none}em{font-style:normal;color:${p.settings.accent}}.brand{position:absolute;bottom:20px;left:72px;font:21px Plex,sans-serif;color:#fff;background:#0b1015ed;padding:5px 10px;border-radius:4px}</style>`;
    async function frame(name: string, text: string, activeWord: number | null = null) {
      const words = text ? text.split(' ') : [];
      const phrase = words.map((word, i) => i === activeWord ? `<em>${escapeHtml(word)}</em>` : escapeHtml(word)).join(' ');
      await page.setContent(`${header}<div class="caption">${phrase}</div><div class="brand">${escapeHtml(p.settings.brand)}${mode === 'draft' ? ' · SILENT DRAFT' : ''}</div>`);
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => {
        const caption = document.querySelector<HTMLElement>('.caption')!;
        for (let size = 80; size >= 52; size -= 2) {
          caption.style.fontSize = `${size}px`;
          if (caption.scrollHeight <= size * 1.15 * 2 + 46) break;
        }
        if (caption.scrollHeight > 330) throw new Error('Caption does not fit. Shorten the phrase before rendering.');
      });
      await page.screenshot({ path: path.join(dir, name), omitBackground: true });
    }
    await frame('blank.png', '');
    let cursor = 0;
    for (const [i, cue] of timeline.captions.entries()) {
      const rendered = new Set<string>();
      for (const highlight of highlights[i]) {
        const start = Math.max(cursor, highlight.start);
        const end = Math.min(finalFrames, highlight.end);
        if (end <= start) continue;
        if (start > cursor) frames.push({ file: 'blank.png', duration: (start - cursor) / fps });
        const name = `caption-${i}-${highlight.activeWord ?? 'pause'}.png`;
        if (!rendered.has(name)) { await frame(name, cue.text, highlight.activeWord); rendered.add(name); }
        frames.push({ file: name, duration: (end - start) / fps });
        cursor = end;
      }
    }
    if (cursor < finalFrames) frames.push({ file: 'blank.png', duration: (finalFrames - cursor) / fps });
  } finally { await browser.close(); }
  await writeFile(path.join(dir, 'captions.txt'), frames.map(f => `file '${f.file}'\noption framerate 30\nduration ${f.duration.toFixed(8)}`).join('\n') + "\nfile 'blank.png'\noption framerate 30\n");
  progress(82, 'Compositing video and captions');
  const args = ['-hide_banner','-loglevel','error','-y','-i','picture.mp4','-f','concat','-safe','0','-i','captions.txt'];
  if (mode === 'final') args.push('-i', path.join(artifacts, p.voice!.audio));
  const musicSettings = p.settings.music || defaultMusicSettings;
  const withMusic = mode === 'final' && !!p.music && musicSettings.enabled;
  if (withMusic) args.push('-stream_loop','-1','-i',path.join(artifacts, p.music!.audio));
  const frameInput = mode === 'draft' ? 2 : withMusic ? 4 : 3;
  args.push('-loop','1','-framerate',String(fps),'-i','frame.png');
  args.push('-loop','1','-framerate',String(fps),'-i','opening.png');
  args.push('-loop','1','-framerate',String(fps),'-i',repoOpening.file);
  if (followStart !== undefined) args.push('-loop','1','-framerate',String(fps),'-i','follow.png');
  const followFilter = followStart === undefined ? '' : `[headline];[headline][${frameInput + 3}:v]overlay=enable='gte(t,${followStart})':shortest=1`;
  const pictureFilter = `[0:v][${frameInput + 2}:v]overlay=enable='lt(t,${repoOpening.seconds})':shortest=1[opening];[opening]scale=${videoFrame.contentWidth}:${videoFrame.contentHeight},pad=1080:1920:${videoFrame.x}:${videoFrame.y}:color=black[repo];[repo][${frameInput}:v]overlay=0:0:format=auto:shortest=1[framed];[1:v]format=rgba,fps=30[sub];[framed][sub]overlay=0:1270:format=auto:shortest=1[captioned];[captioned][${frameInput + 1}:v]overlay=0:0:enable='gte(t,${repoOpening.seconds})*lt(t,3)':format=auto:shortest=1${followFilter},format=yuv420p[v]`;
  args.push('-filter_complex',pictureFilter + (withMusic ? `;${musicMixFilter(finalFrames / fps, musicSettings)}` : ''),'-map','[v]');
  if (mode === 'final') {
    args.push('-map',withMusic ? '[a]' : '2:a:0','-c:a','aac','-b:a','160k');
    if (!withMusic) args.push('-af','apad');
  }
  args.push('-t',String(finalFrames / fps),'-c:v','libx264','-preset','veryfast','-crf','20','-threads','2','-movflags','+faststart','video.mp4');
  await run(config.ffmpeg, args, dir);
  const probe = JSON.parse(await run(config.ffprobe, ['-v','error','-show_streams','-show_format','-of','json','video.mp4'], dir));
  if (!probe.streams.some((s: any) => s.codec_type === 'video' && s.width === 1080 && s.height === 1920) || Math.abs(Number(probe.format.duration) - duration) > 0.15 || (mode === 'final' && !probe.streams.some((s: any) => s.codec_type === 'audio'))) throw new Error('Export failed media verification. Intermediate files have been kept.');
  await Promise.all([
    run(config.ffmpeg, ['-hide_banner','-loglevel','error','-y','-i','video.mp4','-t','8','-c','copy','opening-preview.mp4'], dir),
    run(config.ffmpeg, ['-hide_banner','-loglevel','error','-y','-i','video.mp4','-frames:v','1','-q:v','2','cover.jpg'], dir),
    writeFile(path.join(dir, 'captions.srt'), subtitles(timeline.captions, 'srt')),
    writeFile(path.join(dir, 'captions.vtt'), subtitles(timeline.captions, 'vtt')),
    writeFile(path.join(dir, 'manifest.json'), JSON.stringify({ version: 5, mode, inputHash: fingerprint, repository: p.repository, scenes: p.scenes, creativeBrief: p.creativeBrief, commentKeyword: p.commentKeyword, repoOpening, followBanner: followStart === undefined ? undefined : { ...followBanner, start: followStart }, visuals: p.visuals, settings: p.settings, music: { applied: withMusic, asset: p.music || null, settings: musicSettings }, captures: p.captures, camera, transitionSeconds: transition, voiceKey: mode === 'final' ? p.voice!.key : null, timeline, output: { width: 1080, height: 1920, fps, duration, frame: { ...videoFrame, style: 'muted-copper', overlay: 'frame.png' } }, note: mode === 'draft' ? 'Silent preview. Caption timing is estimated.' : p.voice?.provider === 'voicestudio' ? 'Narration generated locally with VoiceStudio; captions aligned locally to the original script.' : 'Narration and captions generated with ElevenLabs.' }, null, 2)),
  ]);
  progress(100, mode === 'draft' ? 'Silent draft ready' : 'Final video ready');
  return { id, mode, video: `${relative}/video.mp4`, srt: `${relative}/captions.srt`, vtt: `${relative}/captions.vtt`, manifest: `${relative}/manifest.json`, openingPreview: `${relative}/opening-preview.mp4`, cover: `${relative}/cover.jpg`, duration, createdAt: new Date().toISOString(), inputHash: fingerprint };
}
