import { DatabaseSync } from 'node:sqlite';
import { withInstagramEpisodeDefaults, type Sprint } from '../shared/sprint';

export class SprintStore {
  private db: DatabaseSync;
  private readonly id: string;
  constructor(file: string, seed: Sprint) {
    this.id = seed.id;
    this.db = new DatabaseSync(file);
    this.db.exec('CREATE TABLE IF NOT EXISTS video_sprints (id TEXT PRIMARY KEY, revision INTEGER NOT NULL, data TEXT NOT NULL)');
    this.db.prepare('INSERT OR IGNORE INTO video_sprints VALUES (?, ?, ?)').run(seed.id, seed.revision, JSON.stringify(seed));
  }
  get(): Sprint {
    const sprint: Sprint = JSON.parse(String(this.db.prepare('SELECT data FROM video_sprints WHERE id=?').get(this.id)!.data));
    if (this.id.endsWith('-instagram')) sprint.episodes = sprint.episodes.map(withInstagramEpisodeDefaults);
    return sprint;
  }
  save(sprint: Sprint, revision: number) {
    const updated = { ...sprint, revision: revision + 1 };
    const result = this.db.prepare('UPDATE video_sprints SET revision=?, data=? WHERE id=? AND revision=?').run(updated.revision, JSON.stringify(updated), sprint.id, revision);
    if (!result.changes) throw Object.assign(new Error('Sprint changed in another window. Reload before saving.'), { statusCode: 409 });
    return updated;
  }
  close() { this.db.close(); }
}
