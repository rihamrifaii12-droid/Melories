import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MelButtonComponent } from './button';

@Component({
  imports: [MelButtonComponent],
  template: `
    <button mel-button type="submit">Enregistrer</button>
    <button mel-button variant="secondary" type="button" disabled>Annuler</button>
    <a mel-button variant="ghost" href="/login">Connexion</a>
  `,
})
class ButtonExample {}

describe('MelButtonComponent', () => {
  it('applique les trois variantes et préserve les contrôles natifs', async () => {
    const fixture = TestBed.createComponent(ButtonExample);
    await fixture.whenStable();

    const [primary, secondary, ghost] = fixture.nativeElement.querySelectorAll('[mel-button]');
    expect(primary.dataset.variant).toBe('primary');
    expect(primary.type).toBe('submit');
    expect(primary.textContent).toContain('Enregistrer');
    expect(secondary.dataset.variant).toBe('secondary');
    expect(secondary.disabled).toBe(true);
    expect(ghost.dataset.variant).toBe('ghost');
    expect(ghost.getAttribute('href')).toBe('/login');
  });
});
