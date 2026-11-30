import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { RevealDirective } from './reveal';

@Component({
  imports: [RevealDirective],
  template: '<p appReveal>Scène</p>',
})
class RevealExample {}

describe('RevealDirective', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('révèle le contenu à sa première intersection', async () => {
    let notify: IntersectionObserverCallback | undefined;
    const disconnect = vi.fn();
    const observe = vi.fn();
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback: IntersectionObserverCallback) { notify = callback; }
      observe = observe;
      disconnect = disconnect;
    });
    const fixture = TestBed.createComponent(RevealExample);
    await fixture.whenStable();
    const paragraph = fixture.nativeElement.querySelector('p');

    expect(observe).toHaveBeenCalledWith(paragraph);
    expect(paragraph.classList.contains('reveal-pending')).toBe(true);
    notify?.([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
    expect(paragraph.classList.contains('reveal-pending')).toBe(false);
    expect(disconnect).toHaveBeenCalled();
  });

  it('laisse le contenu visible si les animations sont réduites', async () => {
    const createObserver = vi.fn();
    vi.stubGlobal('IntersectionObserver', createObserver);
    vi.stubGlobal('matchMedia', () => ({ matches: true }));

    const fixture = TestBed.createComponent(RevealExample);
    await fixture.whenStable();

    expect(createObserver).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('p').classList.contains('reveal-pending')).toBe(false);
  });
});
