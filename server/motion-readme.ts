import { access, mkdir, rename, rm } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';
import { motionRaw, motionSource, type MotionAsset, type MotionCandidate } from '../shared/motion';
import { artifacts, config } from './config';
import { run } from './process';
import { escapeHtml } from './render';
import { allowedImage, readmeSections } from './repository';

export async function captureMotionReadme(candidate: MotionCandidate) {
  const file = candidate.readmePath ?? 'README.md';
  const relative = `motion/${candidate.id}/media/${candidate.commit}/readme-scroll-v1.png`;
  const destination = path.join(artifacts, relative);
  try {
    await access(destination);
  } catch {
    const rawUrl = motionRaw(candidate, { path: file });
    const response = await fetch(rawUrl, { redirect: 'error', signal: AbortSignal.timeout(15_000) });
    if (!response.ok) throw new Error(`GitHub could not serve the pinned README (${response.status}).`);
    const markdown = await response.text();
    if (Buffer.byteLength(markdown) > 1_000_000) throw new Error('The README exceeds the 1 MB capture limit.');
    const sections = readmeSections(markdown, rawUrl).slice(0, 3);
    if (!sections.length) throw new Error('The pinned README has no readable sections.');
    await mkdir(path.dirname(destination), { recursive: true });
    const temporary = `${destination}.tmp.png`;
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
      await page.route('**/*', route => {
        const request = route.request();
        const url = request.url();
        const still = request.resourceType() === 'image' && allowedImage(url) && !/shields\.io|\/badges?\b|\.(gif|mp4|webm)(\?|$)/i.test(url);
        return still ? route.continue() : route.abort();
      });
      await page.setContent(`<!doctype html><style>
        *{box-sizing:border-box}html,body{margin:0;color:#202732;background:#f9fafb;font:36px/1.48 Arial,sans-serif}
        .repo{background:#f0f2f5;padding:158px 74px 26px;border-bottom:2px solid #d8dde5;font-size:32px;overflow-wrap:anywhere}.repo b{color:#075cba}.repo span{margin-left:16px;font-size:24px;color:#596474}
        main{padding:32px 74px 88px;background:#fff;min-height:1580px}.label{display:inline-block;border-bottom:4px solid #c86949;padding:0 12px 12px;font-size:24px;font-weight:bold;margin-bottom:24px}
        img{display:block;max-width:100%;max-height:390px;object-fit:contain;margin:24px auto}h1,h2,h3,p{margin:0 0 25px;overflow-wrap:anywhere}h1{font-size:66px;line-height:1.05}h2{font-size:50px;border-bottom:2px solid #e0e4e8;padding-bottom:12px}h3{font-size:40px}a{color:#075cba;text-decoration:none}pre{white-space:pre-wrap;background:#eff2f5;padding:24px;font-size:28px}code{overflow-wrap:anywhere}li{margin-bottom:10px}table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:27px}td,th{padding:10px;border:1px solid #d8dde5;overflow-wrap:anywhere}
      </style><header class="repo">${escapeHtml(candidate.repo.split('/')[0])} / <b>${escapeHtml(candidate.repo.split('/')[1])}</b><span>GitHub repository</span></header><main><div class="label">README</div>${sections.map(section => section.html).join('')}</main>`, { waitUntil: 'domcontentloaded' });
      await page.evaluate(async () => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        await Promise.race([Promise.all([...document.images].map(img => img.decode().catch(() => {}))), new Promise<void>(resolve => { timer = setTimeout(resolve, 3200); })]);
        clearTimeout(timer);
        for (const img of document.images) if (!img.naturalWidth) img.style.display = 'none';
      });
      const height = await page.evaluate(() => Math.min(3600, Math.max(1920, document.documentElement.scrollHeight)));
      await page.setViewportSize({ width: 1080, height });
      await page.screenshot({ path: temporary, animations: 'disabled', timeout: 15000 });
      await rename(temporary, destination);
    } finally {
      await browser.close();
      await rm(temporary, { force: true });
    }
  }
  const height = Number(await run(config.ffprobe, ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=height', '-of', 'csv=p=0', destination]));
  if (!Number.isFinite(height) || height < 1920) throw new Error('The README capture has no usable picture.');
  return { relative, height, source: motionSource(candidate, file) };
}

export async function captureMotionExcerpt(candidate: MotionCandidate, asset: MotionAsset, range: { from: number; to: number }) {
  const { from, to } = range;
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < from || to - from >= 8) {
    throw new Error('Choose up to eight consecutive source lines.');
  }
  const key = Buffer.from(asset.path).toString('base64url');
  const relative = `motion/${candidate.id}/media/${candidate.commit}/excerpt-v1-${key}-${from}-${to}.png`;
  const destination = path.join(artifacts, relative);
  try { await access(destination); return relative; } catch { /* Capture a new source excerpt. */ }

  const response = await fetch(motionRaw(candidate, asset), { redirect: 'error', signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`GitHub could not serve ${asset.path} (${response.status}).`);
  const source = await response.text();
  const lines = source.split(/\r?\n/).slice(from - 1, to);
  if (Buffer.byteLength(source) > 1_000_000 || lines.length !== to - from + 1 || lines.some(line => line.length > 170)) {
    throw new Error(`Choose a shorter source excerpt from ${asset.path}.`);
  }
  await mkdir(path.dirname(destination), { recursive: true });
  const temporary = `${destination}.tmp.png`;
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1080, height: 630 }, deviceScaleFactor: 1 });
    await page.setContent(`<!doctype html><style>
      *{box-sizing:border-box}body{margin:0;padding:44px 60px;color:#eef2ed;background:#152225;font:30px/1.38 monospace}
      header{padding-bottom:18px;margin-bottom:25px;border-bottom:2px solid #375055;color:#f5876b;font-size:24px;overflow-wrap:anywhere}
      .line{display:grid;grid-template-columns:66px 1fr;gap:15px;min-height:1.38em}
      .number{color:#98afb0;text-align:right}.code{white-space:pre-wrap;overflow-wrap:anywhere}
      .highlight{background:#233537;box-shadow:-6px 0 #f5876b}
    </style><header>${escapeHtml(asset.path)}</header><main>${lines.map((line, index) =>
      `<div class="line${index === 0 ? ' highlight' : ''}"><span class="number">${from + index}</span><span class="code">${escapeHtml(line)}</span></div>`).join('')}</main>`);
    const fits = await page.evaluate(() => {
      const main = document.querySelector('main')!;
      if (main.getBoundingClientRect().bottom >= innerHeight - 24) document.body.style.fontSize = '28px';
      return main.getBoundingClientRect().bottom < innerHeight - 24;
    });
    if (!fits) throw new Error(`The source excerpt from ${asset.path} does not fit the shot.`);
    await page.screenshot({ path: temporary, animations: 'disabled', timeout: 15000 });
    await rename(temporary, destination);
  } finally {
    await browser.close();
    await rm(temporary, { force: true });
  }
  return relative;
}
