import { useEffect, useState } from 'react';
import { BookOpen, Download, ExternalLink } from 'lucide-react';
import { blogInputs } from '../shared/blog';
import type { Project } from '../shared/types';
const media = (p: string) => `/artifacts/${p.split('/').map(encodeURIComponent).join('/')}`;
export function BlogArticle({ project, disabled, dirty, canRender, onGenerate, onGenerateBoth }: { project: Project; disabled: boolean; dirty: boolean; canRender: boolean; onGenerate: () => void; onGenerateBoth: () => void }) {
  const article=project.blogs?.[0];
  const [current,setCurrent]=useState(false);
  useEffect(() => {
    let disposed=false;
    void crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(blogInputs(project)))).then(buffer => {
      const key=[...new Uint8Array(buffer)].map(b=>b.toString(16).padStart(2,'0')).join('');
      if (!disposed) setCurrent(article?.inputKey===key);
    });
    return () => { disposed=true; };
  },[project,article]);
  const modelReady=project.settings.provider !== 'manual' && !!project.settings.model;
  return <section className="blog-companion" aria-labelledby="blog-heading"><span className="eyebrow">DEVLOOT BLOG</span><h2 id="blog-heading"><BookOpen size={20}/> Go deeper on this repo</h2><p>Turn the video’s research into a practical article: a worked scenario, documented setup, tradeoffs, and ways to contribute.</p>
    <div className="blog-actions"><button className="button outline compact" disabled={disabled || !modelReady} onClick={onGenerate}>{article ? current && !dirty ? 'Check current draft' : 'Update article draft' : 'Generate article draft'}</button><button className="button outline compact" disabled={disabled || !modelReady || !canRender} onClick={onGenerateBoth}>Generate video + article</button></div>
    {!modelReady && <p className="muted">Choose a writing model in Scenes & settings first.</p>}
    {article && <div className="blog-draft"><h3>{article.title}</h3><p>{article.wordCount.toLocaleString()} words · {current && !dirty ? 'Matches current research and script' : 'Project changed — update the article'} · Editorial draft</p><div className="blog-actions"><a className="button dark compact" href={media(article.preview)} target="_blank" rel="noreferrer">Read draft <ExternalLink size={14}/></a><a href={media(article.markdown)} download><Download size={14}/> Markdown</a><a href={media(article.html)} download>HTML</a><a href={media(article.ghost)} download>Ghost draft JSON</a><a href={media(article.manifest)} download>Sources & SEO</a></div><details><summary>Before publishing</summary><ul>{article.warnings.map(w=><li key={w}>{w}</li>)}</ul><p>The export is a Ghost Admin API payload for <code>posts/?source=html</code>, not a Ghost database import. No post has been sent to Ghost. Review the article and select its author in the blog editor.</p></details></div>}
    <p className="muted">Draft generation uses the selected writing model. Publishing stays in the blog editor.</p>
  </section>;
}
