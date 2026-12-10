let sirenCtx = null;
let sirenOsc = null;
let sirenTimer = null;
let morseActive = false;

export function toggleSiren(buttonEl) {
  if (sirenOsc) {
    clearInterval(sirenTimer);
    try { sirenOsc.stop(); } catch {}
    sirenOsc = null;
    if (buttonEl) buttonEl.textContent = 'Start Loud Siren';
    return false;
  }

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return false;
  sirenCtx = sirenCtx || new AudioCtx();
  const osc = sirenCtx.createOscillator();
  const gain = sirenCtx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.value = 780;
  gain.gain.value = 0.25;
  osc.connect(gain);
  gain.connect(sirenCtx.destination);
  osc.start();
  let high = true;
  sirenTimer = setInterval(() => {
    high = !high;
    osc.frequency.setValueAtTime(high ? 960 : 620, sirenCtx.currentTime);
  }, 350);
  sirenOsc = osc;
  if (buttonEl) buttonEl.textContent = 'Stop Siren';
  return true;
}

export function toggleFlashlightOverlay(overlayEl) {
  const isHidden = overlayEl.hasAttribute('hidden');
  if (isHidden) {
    overlayEl.removeAttribute('hidden');
  } else {
    overlayEl.setAttribute('hidden', '');
  }
}

export async function triggerMorseSOS(statusEl, overlayEl) {
  if (morseActive) {
    morseActive = false;
    overlayEl.setAttribute('hidden', '');
    statusEl.textContent = 'Morse SOS stopped.';
    return;
  }
  morseActive = true;
  statusEl.textContent = 'Transmitting Morse SOS (... --- ...)';
  // S = 3 short, O = 3 long, S = 3 short
  const pattern = [150, 150, 150, 450, 450, 450, 150, 150, 150];
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const ctx = AudioCtx ? new AudioCtx() : null;

  for (const duration of pattern) {
    if (!morseActive) break;
    overlayEl.removeAttribute('hidden');
    if (ctx) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.value = 0.15;
      o.connect(g);
      g.connect(ctx.destination);
      o.start();
      setTimeout(() => { try { o.stop(); } catch {} }, duration);
    }
    await new Promise((r) => setTimeout(r, duration));
    overlayEl.setAttribute('hidden', '');
    await new Promise((r) => setTimeout(r, 150));
  }
  morseActive = false;
  statusEl.textContent = 'Morse SOS cycle complete.';
}

export function initCompass(outputEl) {
  if (!('DeviceOrientationEvent' in window)) {
    outputEl.textContent = 'Compass sensor unavailable on this device—use sun/landmarks (East sunrise, West sunset).';
    return;
  }
  const handler = (event) => {
    const heading = event.webkitCompassHeading ?? (event.alpha != null ? Math.round(360 - event.alpha) : null);
    if (heading == null) {
      outputEl.textContent = 'Compass waiting for sensor permission or unavailable—use landmarks.';
    } else {
      const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
      const cardinal = dirs[Math.round(heading / 45) % 8];
      outputEl.textContent = `Heading: ${Math.round(heading)}° (${cardinal})`;
    }
  };
  window.addEventListener('deviceorientation', handler, { passive: true });
}
