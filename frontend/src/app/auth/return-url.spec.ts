import { internalReturnUrl } from './return-url';

describe('internalReturnUrl', () => {
  it('conserve le chemin interne, ses paramètres et son fragment', () => {
    expect(internalReturnUrl('/studio?instrument=oud#grille')).toBe('/studio?instrument=oud#grille');
  });

  it.each([
    'https://exemple.net/', '//exemple.net/', '/\\exemple.net/', '/%2fexemple.net/',
    '/%5cexemple.net/', '/a/..//exemple.net/', ' /studio', '/\t/exemple.net/',
  ])('refuse la destination %s', (url) => {
    expect(internalReturnUrl(url)).toBeNull();
  });
});
