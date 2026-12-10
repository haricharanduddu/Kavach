import fs from 'fs';
import path from 'path';
import { describe, it, expect } from 'vitest';
import { JSDOM } from 'jsdom';
import axe from 'axe-core';

describe('Accessibility (axe-core)', () => {
  it('has zero critical/serious axe violations on frontend/index.html', async () => {
    const html = fs.readFileSync(path.resolve('frontend/index.html'), 'utf8');
    const dom = new JSDOM(html, { url: 'http://localhost:8080/' });
    const results = await axe.run(dom.window.document.documentElement, {
      rules: {
        'color-contrast': { enabled: false } // jsdom does not compute CSS styles
      }
    });
    expect(results.violations).toEqual([]);
  });
});
