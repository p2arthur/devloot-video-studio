import type { Repository, Section } from '../shared/types';

export function repositoryOpening(repository: Repository) {
  const { owner, name, description, license, sections } = repository;
  const readme = sections.filter(s => !s.kind || s.kind === 'readme').slice(0, 2).map(s => s.html).join('');
  return { owner, name, description, license, readme };
}

/** Keep real README context below the selected section so a scroll has content to reveal. */
export function captureSections(repository: Repository, id: string): Section[] {
  const selected = repository.sections.find(s => s.id === id);
  if (!selected) throw new Error(`Missing scene source: ${id}`);
  if (selected.kind && selected.kind !== 'readme') return [selected];
  const candidates = repository.sections.filter(s => (!s.kind || s.kind === 'readme') && s.id !== id && s.text.trim() && !/install|quick start|getting started|docker|development|sponsor|thanks|acknowledg|credit|changelog|roadmap|contribut|license/i.test(s.title));
  const index = repository.sections.indexOf(selected);
  const following = candidates.filter(s => repository.sections.indexOf(s) > index);
  const earlier = candidates.filter(s => repository.sections.indexOf(s) < index);
  return [selected, ...following, ...earlier].slice(0, 3);
}
