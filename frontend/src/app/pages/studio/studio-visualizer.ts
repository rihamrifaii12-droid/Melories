import { AfterViewInit, Component, effect, ElementRef, inject, Injector, OnDestroy, viewChild } from '@angular/core';
import { AudioEngineService } from '../../audio/audio-engine.service';

@Component({
  selector: 'mel-studio-visualizer',
  template: '<canvas #scope width="280" height="76" role="img" aria-label="Forme d’onde et fréquences de la mélodie"></canvas>',
  styles: ['canvas { display: block; width: 100%; max-width: 280px; border: var(--border-fine); border-radius: var(--radius-sm); background: var(--ivory); }'],
})
export class StudioVisualizerComponent implements AfterViewInit, OnDestroy {
  private readonly audio = inject(AudioEngineService);
  private readonly injector = inject(Injector);
  private readonly scope = viewChild.required<ElementRef<HTMLCanvasElement>>('scope');
  private frame = 0;

  ngAfterViewInit(): void {
    const canvas = this.scope().nativeElement;
    const context = canvas.getContext('2d');
    if (!context) return;
    const styles = getComputedStyle(canvas);
    const burgundy = styles.getPropertyValue('--burgundy').trim();
    const apricot = styles.getPropertyValue('--apricot').trim();
    const wave = new Uint8Array(1024);
    const frequencies = new Uint8Array(512);

    const draw = (playing: boolean) => {
      const analyser = this.audio.analyser;
      const active = playing && analyser;
      const { width, height } = canvas;
      const center = 22;
      context.clearRect(0, 0, width, height);
      context.strokeStyle = burgundy;
      context.beginPath();
      if (active) {
        analyser.getByteTimeDomainData(wave);
        for (let i = 0; i < wave.length; i++) {
          const x = i * width / (wave.length - 1);
          const y = center + (wave[i] - 128) * 0.16;
          if (i === 0) context.moveTo(x, y);
          else context.lineTo(x, y);
        }
        analyser.getByteFrequencyData(frequencies);
        context.fillStyle = apricot;
        for (let i = 0; i < 28; i++) {
          const barHeight = frequencies[i * 3] * 30 / 255;
          context.fillRect(i * 10 + 3, height - 4 - barHeight, 5, barHeight);
        }
      } else {
        context.moveTo(0, center);
        context.lineTo(width, center);
      }
      context.stroke();
      if (playing) this.frame = requestAnimationFrame(() => draw(true));
    };

    effect(() => {
      cancelAnimationFrame(this.frame);
      draw(this.audio.isPlaying());
    }, { injector: this.injector });
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
  }
}
