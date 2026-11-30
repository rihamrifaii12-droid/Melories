import { TestBed } from '@angular/core/testing';
import { LogoComponent } from './logo';

describe('LogoComponent', () => {
  it('affiche un logo compact sans arche ni fleur', async () => {
    const fixture = TestBed.createComponent(LogoComponent);
    fixture.componentRef.setInput('size', 'sm');
    await fixture.whenStable();

    const logo = fixture.nativeElement.querySelector('svg');
    expect(logo.getAttribute('aria-label')).toBe('Melories');
    expect(logo.querySelector('text').textContent).toBe('Melories');
    expect(logo.querySelector('.clef')).not.toBeNull();
    expect(logo.querySelectorAll('.notes ellipse')).toHaveLength(2);
    expect(logo.querySelector('.arch, .flower')).toBeNull();
  });

  it('affiche une arche et un bougainvillier en grand format', async () => {
    const fixture = TestBed.createComponent(LogoComponent);
    fixture.componentRef.setInput('size', 'lg');
    await fixture.whenStable();

    const logo = fixture.nativeElement.querySelector('svg.large');
    expect(logo.querySelector('.arch')).not.toBeNull();
    expect(logo.querySelector('.flower')).not.toBeNull();
    expect(logo.querySelector('.leaf')).not.toBeNull();
  });
});
