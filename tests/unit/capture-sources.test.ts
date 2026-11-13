import { expect, it } from 'vitest';
import { captureSections } from '../../server/capture-sources';
import { planCamera } from '../../server/camera';
import type { Repository, Scene } from '../../shared/types';
const repository = { sections: ['Overview', 'Highlights', 'Quick Start', 'Technical details', 'FAQ', 'Contributors'].map((title,i) => ({ id: String(i), title, html: `<h2>${title}</h2><p>Real README material.</p>`, text: title })) } as Repository;
it('captures real surrounding material without installation or account-list filler', () => {
  expect(captureSections(repository, '0').map(s => s.title)).toEqual(['Overview', 'Highlights', 'Technical details']);
  expect(captureSections(repository, '4').map(s => s.title)).toEqual(['FAQ', 'Overview', 'Highlights']);
});
it('keeps profile cards separate from README material', () => {
  const owner = { id: 'owner', title: 'Owner', text: 'Public profile', html: '<p>Public profile</p>', kind: 'owner' as const };
  expect(captureSections({ ...repository, sections: [...repository.sections, owner] }, 'owner')).toEqual([owner]);
});
it('provides visible readable travel on a ten-second scene with surrounding content', () => {
  const scene = { sectionId: '0', motion: 'scroll' } as Scene;
  const [shot] = planCamera([scene], [{ sceneId: '0', start: 0, end: 10 }], { '0': 'source' }, { source: { height: 3000, sections: { '0': 0 } } }, 10);
  expect(shot.motion).toBe('scroll'); expect(shot.endY - shot.startY).toBeGreaterThan(600); expect(shot.endY).toBeLessThanOrEqual(1080);
});
