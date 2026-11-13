import { describe, expect, it } from 'vitest';
import { cameraExpression, cameraMoves, planCamera, type CaptureGeometry } from '../../server/camera';
import type { Scene, SceneTiming } from '../../shared/types';
const scenes: Scene[] = ['intro','install','examples'].map(id => ({ id, sectionId: id, title: id, narration: 'A complete sentence.', evidence: '', motion: 'scroll' }));
const timings: SceneTiming[] = scenes.map((s,i) => ({ sceneId: s.id, start: i*5, end: (i+1)*5 }));
const captures = { intro: 'a.png', install: 'b.png', examples: 'c.png' };
const geometry: Record<string, CaptureGeometry> = { 'a.png': { height: 6000, sections: { intro: 0, install: 1200, examples: 2600 } }, 'b.png': { height: 5000, sections: { install: 0, examples: 1400 } }, 'c.png': { height: 3000, sections: { examples: 0 } } };
describe('readable source camera', () => {
  it('uses one gentle pass with reading pauses, never loops through the page', () => {
    const shots = planCamera(scenes.slice(0,1), [{ sceneId: 'intro', start: 0, end: 55 }], captures, geometry, 55);
    expect(shots).toHaveLength(1);
    expect(shots[0].frames).toBe(1650);
    const [move] = cameraMoves(shots[0]);
    expect(move.start).toBe(1);
    expect(move.duration + move.start).toBeLessThan(55);
    expect(move.distance / move.duration * 1.5).toBeLessThanOrEqual(130);
    expect(shots[0].endY).toBeLessThanOrEqual(4080);
    expect(cameraExpression(shots[0])).toContain('3-2*');
  });
  it('cuts to the requested section instead of scrolling past unrelated sections', () => {
    const shots = planCamera(scenes, timings, captures, geometry, 15);
    expect(shots.map(s => s.source)).toEqual(['a.png', 'b.png', 'c.png']);
    expect(shots.every(s => s.startY === 0)).toBe(true);
  });
  it('preserves duration and keeps every crop inside its source', () => {
    const shots = planCamera(scenes, timings, captures, geometry, 15);
    expect(shots.reduce((sum,s) => sum + s.frames, 0)).toBe(450);
    for (const shot of shots) {
      expect(shot.frames).toBeGreaterThan(0);
      expect(shot.startY).toBeGreaterThanOrEqual(0);
      expect(shot.endY).toBeLessThanOrEqual(geometry[shot.source].height - 1920);
    }
  });
  it('keeps an explicit hold at the previous position for a repeated section', () => {
    const repeated = [{ ...scenes[0] }, { ...scenes[0], id: 'again', motion: 'hold' as const }];
    const shots = planCamera(repeated, timings.slice(0,2), captures, geometry, 10);
    const previous = shots.at(-2)!;
    const held = shots.at(-1)!;
    expect(held.startY).toBe(previous.endY);
    expect(held.endY).toBe(previous.endY);
    expect(cameraMoves(held)).toEqual([]);
  });
  it('uses another capture when the section is outside the captured range', () => {
    const shots = planCamera(scenes, timings, captures, { ...geometry, 'a.png': { height: 3000, sections: { intro: 0, install: 1200, examples: 2600 } } }, 15);
    expect(shots.some(s => s.source === 'b.png')).toBe(true);
  });
  it.each([1920, 2000])('holds a short %ipx page instead of making rapid tiny loops', height => {
    const shots = planCamera(scenes.slice(0,1), timings.slice(0,1), captures, { 'a.png': { height, sections: { intro: 0 } } }, 5);
    expect(shots).toHaveLength(1);
    expect(shots[0].motion).toBe('hold');
    expect(shots[0].frames).toBe(150);
  });
});

it('keeps the narrated section visible while real surrounding context enters the frame', () => {
  const [shot] = planCamera(scenes.slice(0,1), [{ sceneId: 'intro', start: 0, end: 12 }], captures, { 'a.png': { height: 4000, sections: { intro: 0 }, focusBottom: { intro: 800 } } }, 12);
  expect(shot.motion).toBe('scroll');
  expect(shot.endY).toBe(560);
  expect(800 - shot.endY).toBeGreaterThanOrEqual(240);
});
