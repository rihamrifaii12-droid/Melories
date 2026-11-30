import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SectionLabelComponent } from './section-label';

@Component({
  imports: [SectionLabelComponent],
  template: '<mel-section-label>Studio — 02</mel-section-label>',
})
class LabelExample {}

describe('SectionLabelComponent', () => {
  it('encadre le libellé de parenthèses', async () => {
    const fixture = TestBed.createComponent(LabelExample);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent.trim()).toBe('(Studio — 02)');
  });
});
