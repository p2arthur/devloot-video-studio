import { describe, expect, it } from 'vitest';
import { allowedImage, parseRepositoryUrl, readmeSections, starterExcerpt } from '../../server/repository';
describe('repository import boundaries', () => {
  it('uses complete prose instead of narrating code or arbitrary word slices', () => {
    const section = { id: 'intro', title: 'Examples', text: '', html: '<h2>Examples</h2><pre>import { createRoot } from "react-dom";</pre><p>This example renders a greeting into a container on the page. You can try it online.</p>' };
    expect(starterExcerpt(section)).toBe('This example renders a greeting into a container on the page. You can try it online.');
    expect(starterExcerpt({ ...section, html: '<h2>Packages</h2><table><tr><td>tools tokens sessions</td></tr></table>' })).toBeNull();
  });
  it('accepts public repository roots and strips the git suffix', () => {
    expect(parseRepositoryUrl('https://github.com/microsoft/playwright.git')).toEqual({ owner: 'microsoft', name: 'playwright' });
  });
  it.each(['http://github.com/owner/repo','https://github.com.evil.test/owner/repo','https://user:secret@github.com/owner/repo','https://github.com/owner/repo/tree/main','https://127.0.0.1/owner/repo'])('rejects unexpected origins and paths: %s', url => {
    expect(() => parseRepositoryUrl(url)).toThrow();
  });
  it('removes executable markup and resolves relative images at a pinned revision', () => {
    const sections = readmeSections('# Tool\n\nHello <script>alert(1)</script>\n\n![Screenshot](./assets/demo.png)\n\n<img src="http://localhost:1234/private" onerror="alert(1)">\n\n## Install\n\nUse the package manager.', 'https://raw.githubusercontent.com/owner/repo/abc/README.md');
    expect(sections).toHaveLength(2);
    expect(sections[0].html).not.toMatch(/<script|onerror|localhost/);
    expect(sections[0].html).toContain('https://raw.githubusercontent.com/owner/repo/abc/assets/demo.png');
    expect(sections[1].title).toBe('Install');
    expect(allowedImage('https://raw.githubusercontent.com.evil.test/a.png')).toBe(false);
  });
});
