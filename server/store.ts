import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { config, artifacts } from './config';
import type { Project, Job } from '../shared/types';
mkdirSync(artifacts, { recursive: true });
const db = new DatabaseSync(path.join(config.data, 'studio.sqlite'));
db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY, data TEXT NOT NULL);');
export function projects(): Project[] {
  return db.prepare('SELECT data FROM projects').all().map(row => JSON.parse(String(row.data))).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
export function project(id: string): Project {
  const row = db.prepare('SELECT data FROM projects WHERE id=?').get(id);
  if (!row) throw Object.assign(new Error('Project not found'), { statusCode: 404 });
  return JSON.parse(String(row.data));
}
export function saveProject(p: Project) {
  p.updatedAt = new Date().toISOString();
  p.revision += 1;
  db.prepare('INSERT OR REPLACE INTO projects VALUES (?, ?)').run(p.id, JSON.stringify(p));
  return p;
}
export function jobs(): Job[] {
  return db.prepare('SELECT data FROM jobs').all().map(row => JSON.parse(String(row.data))).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
export function saveJob(j: Job) {
  j.updatedAt = new Date().toISOString();
  db.prepare('INSERT OR REPLACE INTO jobs VALUES (?, ?)').run(j.id, JSON.stringify(j));
}
export function busy(id: string) { return jobs().some(j => j.projectId === id && ['queued', 'running'].includes(j.status)); }
// Never automatically retry a paid operation after an uncertain process exit.
for (const j of jobs()) if (['queued', 'running'].includes(j.status)) {
  saveJob({ ...j, status: 'interrupted', message: 'Server restarted. Review this job before running it again.' });
}
