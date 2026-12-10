# Spectrum

A standalone, local acoustic instrument for listening rooms. Spectrum presents a logarithmic LED spectrum, a weighted digital sound level meter, session statistics, calibration, and a clearly marked synthetic demo. It requires no server-side processing, framework, external service, or production build.

## Run and install

Run `python3 -m http.server 8000` in this directory and open `http://localhost:8000/`. A microphone requires a secure context: localhost or HTTPS. For GitHub Pages, push this directory to a repository, enable Pages using GitHub Actions, and run the included workflow. All application URLs are relative, including on repository subpaths. On iPad, open the HTTPS site in Safari, choose Share → Add to Home Screen, and launch it from the Home Screen. Landscape is recommended. Focus uses CSS and works without the Fullscreen API.

After the first successful load and service-worker installation, the app can load offline, subject to browser storage, permission, and device limitations. Updates replace the versioned cache; if an old version persists, close and reopen the app. Increase the cache version in `sw.js` when deploying changes.

## Using Spectrum

Start Listening requests a microphone; Demo Mode requires no permission and is always labeled as synthetic. Settings offers display themes, FFT size, band count, sensitivity, visual tilt and smoothing, weighting, calibration, session metadata and export. Stop releases microphone tracks. Save Session stores derived statistics locally; export JSON or CSV to keep them. Reset Statistics starts a fresh measurement interval. Weighting and calibration changes reset statistics to prevent mixing measurement conventions. The screen wake lock is requested when available. Backgrounding stops live capture to avoid stale readings.

If capture fails, check HTTPS, browser microphone permission, system privacy settings, and device availability. Some browsers do not expose or honor audio processing settings. Spectrum warns if automatic gain control, echo cancellation, or noise suppression is enabled or cannot be verified. Device and FFT changes take effect after restarting capture. Safari, Firefox and Chromium support varies with OS and version; no physical iPad testing is claimed.

## Calibration and interpretation

Before calibration the meter shows weighted **dBFS**, not physical sound pressure. To estimate SPL, use a reference sound level meter and a stable signal, match frequency and time weighting, enter the reference reading, and capture five seconds. Profiles are stored locally by microphone device identifier where available; browsers may change or conceal identifiers. Calibration is an offset, not a frequency-response correction. A different microphone, browser processing setting, gain, or device can invalidate it. The app is not IEC 61672 compliant and is not a professional sound level meter. Reference calibration settings are recorded and should be matched when measuring.

## DSP methodology

The Web Audio `AnalyserNode` supplies overlapping, browser-scheduled FFT snapshots at roughly 10 Hz, independent of display refresh. Its standard Blackman window and 1/N FFT normalization are corrected using the window's mean-square gain and the two-sided-to-one-sided factor. Positive-frequency bin powers are summed into logarithmic 20 Hz–min(20 kHz, Nyquist) bands. Low bands narrower than a bin may be empty; 8192 samples trades roughly 5.86 Hz resolution at 48 kHz for a 171 ms window. The visualization's attack, release, peak hold, tilt and gain never modify measurement power.

A and C weighting use the standard analog frequency-response equations applied to each bin's power; Z is unweighted. DC is excluded. Fast and Slow are exponential power averages with 0.125 s and 1 s time constants. Leq is the time-weighted arithmetic mean of weighted power, converted to dB; it is not an average of dB readings. The meter is a snapshot-based approximation, not a continuous sample-accurate integrator: overlap, browser scheduling, FFT resolution and background suspension can affect transient measurements. Digital RMS and peak are calculated from the most recent time-domain FFT window. Full-scale sine RMS is approximately −3.01 dBFS. Clipping indicates a sampled magnitude of at least 0.999, and may miss intersample peaks. Frequency weighting below the FFT resolution is approximate.

## Architecture and privacy

`js/engine.js` defines a local engine with `start`, `stop`, `configure`, `subscribe`, `reset`, and `destroy`; `js/dsp.js` contains reusable math and `js/render.js` draws independently. Analysis frame schema version 1 contains timestamp, band centers and levels, digital RMS and peak, weighted level, Leq, maximum, calibration flag, signal status, and configuration metadata. A future remote engine can implement the same interface and deliver processed frames, but no remote engine or audio transport exists here. The app never transmits or persists microphone audio. If explicitly enabled, it sends derived metrics to the configured OTLP endpoint. Preferences, calibration profiles and derived session records are stored in localStorage on this browser. Clearing site data removes them. Export files may contain user-entered metadata.

## Development

Run `npm test` with a recent Node.js for deterministic math tests; Node is not needed to run the site. Tests cover signal RMS, clipping, weighting reference values, spectral power aggregation, energy averaging, time constants, calibration and peak hold. Weighting references use a 0.2 dB tolerance. Real microphone and browser behavior should additionally be verified on target hardware. See `docs/architecture.md`.

## Optional OpenTelemetry export

Settings → OpenTelemetry sends derived metrics via OTLP/HTTP JSON to the full metrics endpoint (usually `/v1/metrics`) at the selected interval during live capture. Export is off on each page load; the endpoint and interval are saved as preferences. The test button sends one actual live measurement. Demo frames, microphone samples and session metadata are never sent. Calibrated SPL and digital dBFS use separate metric names. Failed exports are reported and not queued; collection continues locally. The Collector must permit the site origin with CORS. An HTTPS deployment generally needs an HTTPS endpoint for network access; localhost may work on the same device depending on browser private-network rules. Do not enter secrets in the URL. For remote access, use a suitably secured proxy or Collector; avoid exposing an unauthenticated endpoint to the public internet.
