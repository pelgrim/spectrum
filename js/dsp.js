// Web Audio's AnalyserNode uses a Blackman window and 1/N FFT normalization.
export const db = p => p > 0 ? 10 * Math.log10(p) : -Infinity;
export const power = d => Number.isFinite(d) ? 10 ** (d / 10) : 0;
export function weighting(f, kind) {
  if (kind === 'Z') return 0;
  if (f <= 0) return -Infinity;
  const f2=f*f, hi=12194**2;
  if(kind==='A') return 20*Math.log10(hi*f2*f2/((f2+20.6**2)*Math.sqrt((f2+107.7**2)*(f2+737.9**2))*(f2+hi)))+2;
  return 20*Math.log10(hi*f2/((f2+20.6**2)*(f2+hi)))+0.06;
}
export function bands(count, sampleRate) { const top=Math.min(20000,sampleRate/2); return Array.from({length:count},(_,i)=>({low:20*(top/20)**(i/count),high:20*(top/20)**((i+1)/count),center:20*(top/20)**((i+.5)/count)})); }
export function analyzeBins(bins, sampleRate, fftSize, definitions, kind='Z') {
  const out=new Float64Array(definitions.length); let weighted=0, dominant=0, dominantPower=0;
  // Divide by Blackman mean-square gain; double positive-frequency bins.
  const correction=2/(0.42**2+0.5**2/2+0.08**2/2);
  for(let i=1;i<bins.length;i++){const f=i*sampleRate/fftSize, p=power(bins[i])*correction; if(p>dominantPower){dominantPower=p;dominant=f} weighted+=p*power(weighting(f,kind)); if(f>=20){const index=definitions.findIndex(b=>f>=b.low&&f<b.high);if(index>=0)out[index]+=p}}
  return {bands:out,weighted,dominant};
}
export function timeWeight(previous, current, dt, tau){return previous+(current-previous)*(1-Math.exp(-dt/tau));}
export function rms(samples){let sum=0,peak=0;for(const x of samples){sum+=x*x;peak=Math.max(peak,Math.abs(x));}return {rms:Math.sqrt(sum/samples.length),peak,clipped:peak>=0.999};}
export function calibrationOffset(reference, measured){if(!Number.isFinite(reference)||!Number.isFinite(measured))throw new Error('A stable signal and valid reference are required.');return reference-measured;}
export function peakStep(peak, value, hold, dt){if(value>=peak)return {peak:value,hold:1.2};if(hold>0)return {peak,hold:Math.max(0,hold-dt)};return {peak:Math.max(value,peak-18*dt),hold:0};}
