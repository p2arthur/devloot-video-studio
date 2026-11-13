import { config } from './config';
import { GitHubAppAuth } from './github-auth';

export const githubApp = config.githubAppClientId || config.githubAppKeyPath
  ? new GitHubAppAuth({ clientId: config.githubAppClientId, privateKeyPath: config.githubAppKeyPath, installationId: config.githubAppInstallationId }) : undefined;

async function githubResponse(route: string, publicContents: boolean, accept: string, timeout: number) {
  let token = githubApp ? await githubApp.getToken() : config.githubToken;
  const request = () => fetch(`https://api.github.com${route}`, {
    redirect: 'error',
    headers: { Accept: accept, 'User-Agent': 'DevLoot-Video-Studio', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    signal: AbortSignal.timeout(timeout),
  });
  let response = await request();
  if (response.status === 401 && githubApp && token) {
    githubApp.invalidate(token); token = await githubApp.getToken(); response = await request();
  }
  if (publicContents && githubApp && [403, 404].includes(response.status) && response.headers.get('x-ratelimit-remaining') !== '0') {
    token = ''; response = await request();
  }
  if (!response.ok) throw new Error(response.status === 403 || response.status === 429
    ? 'GitHub access or rate limit reached. Check public read access or retry after the limit resets.'
    : `GitHub returned ${response.status}. Check the credentials and that the repository and README are public.`);
  return response;
}

/** Public repository reads; Apps without Contents permission can use public reads. */
export async function github(route: string, publicContents = false) {
  const response = await githubResponse(route, publicContents, 'application/vnd.github+json', 25000);
  return response.status === 204 ? [] : response.json();
}

/** The rendered README contains GitHub's own proxy URLs for external images. */
export async function githubReadmeHtml(owner: string, name: string, commit: string) {
  const route = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/readme?ref=${encodeURIComponent(commit)}`;
  const response = await githubResponse(route, true, 'application/vnd.github.html+json', 6000);
  return response.text();
}
