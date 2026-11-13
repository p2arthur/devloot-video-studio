import { access, readFile } from 'node:fs/promises';
import path from 'node:path';
import { config } from './config';
import { musicLibrary } from '../shared/music-library';
export async function availableMusicTracks() {
  const tracks = await Promise.all(musicLibrary.map(async track => {
    try { await access(path.join(config.musicLibraryPath, track.file)); return track; } catch { return null; }
  }));
  return tracks.filter((track): track is typeof musicLibrary[number] => track !== null);
}
export async function readLibraryTrack(id: string) {
  const track = musicLibrary.find(t => t.id === id);
  if (!track) throw new Error('Choose a track from the music library.');
  try { return { track, bytes: await readFile(path.join(config.musicLibraryPath, track.file)) }; }
  catch { throw new Error(`Music file missing: ${track.title}. Run npm run setup:music or upload a track.`); }
}
