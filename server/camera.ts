import type { Scene, SceneTiming } from '../shared/types';

export interface CaptureGeometry { height: number; sections: Record<string, number>; focusBottom?: Record<string, number>; }
export interface CameraShot {
  source: string; frames: number; startY: number; targetY: number; endY: number; motion: Scene['motion'];
}
/** Maximum instantaneous speed, including easing. One pass per scene, never a loop. */
export const scrollPixelsPerSecond = 130;
const readingPause = 1;

export function planCamera(scenes: Scene[], timings: SceneTiming[], captures: Record<string, string>, geometry: Record<string, CaptureGeometry>, duration: number, fps = 30): CameraShot[] {
  const shots: CameraShot[] = [];
  for (const [i, scene] of scenes.entries()) {
    const source = captures[scene.sectionId];
    const bounds = geometry[source];
    // Keep the tail of the narrated section on screen as surrounding content enters below it.
    const focusLimit = bounds.focusBottom?.[scene.sectionId];
    const limit = Math.max(0, Math.min(bounds.height - 1920, focusLimit === undefined ? Infinity : focusLimit - 240));
    const targetY = Math.max(0, Math.min(limit, (bounds.sections[scene.sectionId] || 0) - 70));
    const previous = shots.at(-1);
    const repeated = i > 0 && scenes[i - 1].sectionId === scene.sectionId;
    const startY = repeated && previous?.source === source ? previous.endY : targetY;
    const frames = (i === scenes.length - 1 ? Math.ceil(duration * fps) : Math.round(timings[i].end * fps)) - Math.round(timings[i].start * fps);
    if (frames < 1) throw new Error('A scene is too short to render. Adjust the script.');
    const movingSeconds = Math.max(0, (frames - 1) / fps - 2 * readingPause);
    // Smoothstep peaks at 1.5 times its average speed. Bound that peak too.
    const travel = scene.motion === 'scroll' && limit - startY >= 120 ? Math.min(limit - startY, movingSeconds * scrollPixelsPerSecond / 1.5) : 0;
    const endY = startY + Math.max(0, travel);
    shots.push({ source, frames, startY, targetY: startY, endY, motion: travel > 1 ? 'scroll' : 'hold' });
  }
  return shots;
}

export function cameraMoves(shot: CameraShot, fps = 30) {
  const seconds = (shot.frames - 1) / fps;
  const distance = shot.endY - shot.startY;
  if (shot.motion === 'hold' || distance <= 1 || seconds <= 2 * readingPause) return [];
  return [{ start: readingPause, duration: seconds - 2 * readingPause, distance }];
}

/** Read the opening, drift gently to the next detail, then settle for the cut. */
export function cameraExpression(shot: CameraShot, fps = 30) {
  return String(shot.startY) + cameraMoves(shot, fps).map(move => {
    const progress = `min(1,max(0,(t-${move.start})/${move.duration}))`;
    return `+(${move.distance})*${progress}*${progress}*(3-2*${progress})`;
  }).join('');
}
