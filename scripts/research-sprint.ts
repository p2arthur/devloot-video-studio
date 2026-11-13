import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { importRepository, scriptSources } from '../server/repository';

const repos = ['excalidraw/excalidraw','hoppscotch/hoppscotch','AykutSarac/jsoncrack.com','louislam/uptime-kuma','carbon-app/carbon','microsoft/playwright','sxyazi/yazi','immich-app/immich','mermaid-js/mermaid','usebruno/bruno','localsend/localsend','AppFlowy-IO/AppFlowy','heyform/heyform','mockoon/mockoon','charmbracelet/vhs','appwrite/appwrite','slidevjs/slidev','sharkdp/bat','jesseduffield/lazygit','gethomepage/homepage'];
await mkdir('data/sprint-research', { recursive: true });
for (const repo of repos) {
  const file = `data/sprint-research/${repo.replace('/', '--')}.json`;
  try {
    const cached = await readFile(file, 'utf8').then(JSON.parse).catch(() => null);
    const source = cached || await importRepository(`https://github.com/${repo}`);
    if (!cached) await writeFile(file, JSON.stringify(source, null, 2));
    console.log(JSON.stringify({ repo, license: source.license, archived: source.metadata?.archived, commit: source.commit, description: source.description, sections: scriptSources(source).map(s => ({ id: s.id, title: s.title, text: s.text.slice(0, 1600) })).slice(0, 8) }));
  } catch (e) { console.log(JSON.stringify({ repo, error: String(e) })); }
}
