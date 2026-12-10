// A small OTLP/HTTP JSON metrics exporter. No microphone samples leave the browser.
const attr = (key, value) => ({key, value: {stringValue: String(value)}});
export function metricsPayload(frame, calibration, timeWeighting) {
  if (!frame || frame.signalStatus !== 'live') throw new Error('Inicie a captura ao vivo para enviar métricas.');
  const timestamp = (BigInt(Math.trunc(frame.timestamp)) * 1000000n).toString();
  const calibrated = Boolean(calibration), offset = calibrated ? calibration.offset : 0;
  const attrs = [attr('spectrum.calibration', calibrated ? 'estimated_spl' : 'uncalibrated'), attr('spectrum.frequency_weighting', frame.weighting), attr('spectrum.time_weighting', timeWeighting)];
  const metrics = [];
  function gauge(name, description, unit, value, extra = []) {
    if (!Number.isFinite(value)) return;
    metrics.push({name, description, unit, gauge: {dataPoints: [{attributes: [...attrs, ...extra], timeUnixNano: timestamp, asDouble: value}]}});
  }
  const unit = calibrated ? 'dB SPL' : 'dBFS';
  gauge(calibrated ? 'spectrum.sound.level.spl' : 'spectrum.sound.level.dbfs', 'Frequency and time weighted sound level; SPL is an estimate when calibrated.', unit, frame.level + offset);
  gauge(calibrated ? 'spectrum.sound.leq.spl' : 'spectrum.sound.leq.dbfs', 'Session equivalent continuous sound level.', unit, frame.leq + offset);
  gauge(calibrated ? 'spectrum.sound.max.spl' : 'spectrum.sound.max.dbfs', 'Maximum time-weighted level during the session.', unit, frame.max + offset);
  gauge('spectrum.signal.rms', 'Digital RMS level.', 'dBFS', 20 * Math.log10(frame.rms));
  gauge('spectrum.signal.peak', 'Digital peak level.', 'dBFS', 20 * Math.log10(frame.peak));
  gauge('spectrum.session.duration', 'Elapsed measurement time.', 's', frame.elapsed);
  // Band values always remain digital and independent of sound-level weighting.
  const points = frame.bandLevels.flatMap((value, i) => Number.isFinite(value) && Number.isFinite(frame.centers[i]) ? [{attributes:[attr('spectrum.frequency.center_hz', frame.centers[i])], timeUnixNano:timestamp, asDouble:value}] : []);
  if (points.length) metrics.push({name:'spectrum.band.level',description:'Unweighted spectral band power level.',unit:'dBFS',gauge:{dataPoints:points}});
  return {resourceMetrics:[{resource:{attributes:[attr('service.name','spectrum')]},scopeMetrics:[{scope:{name:'spectrum.browser',version:'1.0.0'},metrics}]}]};
}
export function validateEndpoint(value) {
  let url; try {url = new URL(value)} catch {throw new Error('Informe a URL completa do endpoint OTLP/HTTP.')}
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.hash) throw new Error('Use uma URL HTTP(S), sem credenciais ou fragmento.');
  return url.href;
}
export async function sendMetrics(endpoint, frame, calibration, timeWeighting, signal) {
  const response = await fetch(validateEndpoint(endpoint), {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(metricsPayload(frame,calibration,timeWeighting)),signal,credentials:'omit',redirect:'error'});
  if (!response.ok) throw new Error(`O endpoint respondeu HTTP ${response.status}.`);
  const body = await response.text();
  if (body) {let data; try {data=JSON.parse(body)} catch {throw new Error('O endpoint retornou uma resposta OTLP inválida.')}; const partial=data.partialSuccess || data.partial_success; if(partial && (Number(partial.rejectedDataPoints || partial.rejected_data_points || 0)>0 || partial.errorMessage || partial.error_message)) throw new Error(`Aceitação parcial: ${partial.errorMessage || partial.error_message || 'pontos rejeitados'}`)}
}
