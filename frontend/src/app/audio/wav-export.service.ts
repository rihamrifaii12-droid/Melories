import { Injectable } from '@angular/core';
import { CompositionNote } from '../models/composition.model';
import { createAudioMix } from './audio-engine.service';
import { INSTRUMENTS, preloadInstrumentSamples } from './instruments/registry';
import { noteToFrequency } from './pitch';
import { stepDuration } from './sequence-timing';

export function encodeWav(channels: readonly Float32Array[], sampleRate: number): ArrayBuffer {
  const frames = channels[0].length;
  const blockAlign = channels.length * 2;
  const dataSize = frames * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const bytes = new DataView(buffer);
  const text = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) bytes.setUint8(offset + i, value.charCodeAt(i));
  };

  text(0, 'RIFF');
  bytes.setUint32(4, 36 + dataSize, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  bytes.setUint32(16, 16, true);
  bytes.setUint16(20, 1, true);
  bytes.setUint16(22, channels.length, true);
  bytes.setUint32(24, sampleRate, true);
  bytes.setUint32(28, sampleRate * blockAlign, true);
  bytes.setUint16(32, blockAlign, true);
  bytes.setUint16(34, 16, true);
  text(36, 'data');
  bytes.setUint32(40, dataSize, true);

  for (let frame = 0, offset = 44; frame < frames; frame++) {
    for (const channel of channels) {
      const sample = Math.max(-1, Math.min(1, channel[frame]));
      bytes.setInt16(offset, Math.round(sample * (sample < 0 ? 32768 : 32767)), true);
      offset += 2;
    }
  }
  return buffer;
}

export function wavFilename(title: string): string {
  const stem = title.trim().replace(/[<>:"/\\|?*\p{Cc}]/gu, '-').slice(0, 100).replace(/[. ]+$/, '');
  const safe = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(stem) ? '_' + stem : stem;
  return (safe || 'Mélodie') + '.wav';
}

@Injectable({ providedIn: 'root' })
export class WavExportService {
  async render(
    notes: readonly CompositionNote[], tempo: number, volume: number, reverb: number,
    title: string, onProgress: (value: number) => void,
  ): Promise<File> {
    if (!notes.length) throw new RangeError('Ajoutez une note avant d’exporter.');
    const step = stepDuration(tempo);
    const sampleRate = 44100;
    const seconds = Math.max(1, Math.max(...notes.map((note) => (note.step + note.duration) * step)) + 1.65);
    const context = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
    onProgress(2);
    await preloadInstrumentSamples(context, notes.map((note) => note.instrument));
    const { master } = createAudioMix(context, volume, reverb);
    for (const note of notes) {
      INSTRUMENTS[note.instrument].play(
        context, master, noteToFrequency(note.pitch), note.duration * step, note.step * step,
      );
    }

    onProgress(5);
    const audio = await context.startRendering();
    onProgress(95);
    const wave = encodeWav([audio.getChannelData(0), audio.getChannelData(1)], audio.sampleRate);
    onProgress(100);
    return new File([wave], wavFilename(title), { type: 'audio/wav' });
  }
}
