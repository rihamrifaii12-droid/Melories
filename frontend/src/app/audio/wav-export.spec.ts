import { encodeWav, wavFilename } from './wav-export.service';

describe('Export WAV', () => {
  it('écrit un WAV PCM 16 bits stéréo avec tailles et échantillons entrelacés', () => {
    const wave = encodeWav([new Float32Array([1, 0]), new Float32Array([-1, 0.5])], 44100);
    const bytes = new DataView(wave);
    const tag = (start: number) => String.fromCharCode(...new Uint8Array(wave, start, 4));
    expect(tag(0)).toBe('RIFF');
    expect(tag(8)).toBe('WAVE');
    expect(tag(12)).toBe('fmt ');
    expect(tag(36)).toBe('data');
    expect(wave.byteLength).toBe(52);
    expect(bytes.getUint32(4, true)).toBe(44);
    expect(bytes.getUint16(20, true)).toBe(1);
    expect(bytes.getUint16(22, true)).toBe(2);
    expect(bytes.getUint32(24, true)).toBe(44100);
    expect(bytes.getUint32(28, true)).toBe(176400);
    expect(bytes.getUint32(40, true)).toBe(8);
    expect([44, 46, 48, 50].map((offset) => bytes.getInt16(offset, true))).toEqual([32767, -32768, 0, 16384]);
  });

  it('conserve le titre français dans un nom de fichier portable', () => {
    expect(wavFilename(' Été / Beyrouth ')).toBe('Été - Beyrouth.wav');
    expect(wavFilename('CON')).toBe('_CON.wav');
    expect(wavFilename('  ')).toBe('Mélodie.wav');
  });
});
