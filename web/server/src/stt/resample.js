/** Linear-interpolation resample of Int16 PCM (stateless per chunk; fine for 100 ms frames). */
export function resample(int16, fromRate, toRate) {
  if (fromRate === toRate) return int16;
  const n = Math.floor((int16.length * toRate) / fromRate);
  const out = new Int16Array(n);
  const ratio = fromRate / toRate;
  for (let i = 0; i < n; i++) {
    const pos = i * ratio;
    const i0 = Math.floor(pos);
    const i1 = Math.min(i0 + 1, int16.length - 1);
    const f = pos - i0;
    out[i] = Math.round(int16[i0] * (1 - f) + int16[i1] * f);
  }
  return out;
}

export function toBase64(int16) {
  return Buffer.from(int16.buffer, int16.byteOffset, int16.byteLength).toString('base64');
}
