(() => {
  const figure = document.querySelector('.hero-art');
  const photo = figure.querySelector('img');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  // Points are measured on a 720 × 480 copy of the photograph.
  const photoWidth = 720;
  const photoHeight = 480;
  const patch = { left: 268, top: 158, right: 583, bottom: 305 };
  const arm = new Path2D('M272 243 L380 206 L433 194 L481 178 L548 182 L557 215 L500 222 L435 251 L382 278 L299 294 Z');
  const canvas = document.createElement('canvas');
  canvas.hidden = true;
  canvas.setAttribute('aria-hidden', 'true');

  let context, source, area, sourceCanvas, imageUrl;
  let paintedFrame = null;
  let waves;
  let waveFrame = null;
  let waveStart = 0;
  let lastHandChange = 0;
  const frames = new Map();

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function smoothstep(value) {
    const t = clamp(value, 0, 1);
    return t * t * (3 - 2 * t);
  }

  function prepareImage() {
    try {
      // Give both effects the same pixel grid, regardless of the responsive image's density.
      sourceCanvas = document.createElement('canvas');
      sourceCanvas.width = canvas.width = photoWidth * 2;
      sourceCanvas.height = canvas.height = photoHeight * 2;
      const sourceContext = sourceCanvas.getContext('2d', { willReadFrequently: true });
      sourceContext.drawImage(photo, 0, 0, sourceCanvas.width, sourceCanvas.height);
      const scale = canvas.width / photoWidth;
      area = {
        x: Math.round(patch.left * scale),
        y: Math.round(patch.top * scale),
        width: Math.round((patch.right - patch.left) * scale),
        height: Math.round((patch.bottom - patch.top) * scale),
        scale
      };
      source = sourceContext.getImageData(area.x, area.y, area.width, area.height);
      context = canvas.getContext('2d');
      imageUrl = photo.currentSrc;
      figure.append(canvas);
      return true;
    } catch {
      stop();
      return false;
    }
  }

  function getPhotoPoint(event) {
    const rect = photo.getBoundingClientRect();
    const scale = Math.max(rect.width / photoWidth, rect.height / photoHeight);
    const [, vertical] = getComputedStyle(photo).objectPosition.split(' ');
    const x = (event.clientX - rect.left - (rect.width - photoWidth * scale) / 2) / scale;
    const y = (event.clientY - rect.top - (rect.height - photoHeight * scale) * parseFloat(vertical) / 100) / scale;
    return [x, y];
  }

  function makeFrame(pose) {
    const { width, height, scale } = area;
    const pixels = source.data;
    const output = context.createImageData(width, height);
    const data = output.data;
    const slide = pose * 0.48;
    const lift = -4.5 + 0.07 * pose ** 2 + pose * 0.16;

    for (let col = 0; col < width; col++) {
      const x = patch.left + col / scale;
      const along = smoothstep((x - 275) / 244) * (1 - smoothstep((x - 541) / 39));
      if (along === 0) continue;
      const wrist = smoothstep((x - 370) / 155);
      const center = x < 470 ? 272 - (x - 280) * 0.33 : 209 - (x - 470) * 0.14;
      const top = center - (48 - 8 * wrist);
      // The lower edge stays above the seated subject's head.
      const bottom = center + (34 - 20 * wrist);
      const core = 14 - 8 * wrist;
      const upperCore = center - core;
      const lowerCore = center + core;
      const dy = lift * along;
      const movedUpper = upperCore + dy;
      const movedLower = lowerCore + dy;

      const startRow = Math.max(0, Math.floor((top - patch.top) * scale) + 1);
      const endRow = Math.min(height, Math.ceil((bottom - patch.top) * scale));
      for (let row = startRow; row < endRow; row++) {
        const y = patch.top + row / scale;
        const target = (row * width + col) * 4;

        // Move the arm as a band. The surrounding photograph stretches back
        // to fixed edges so neither the original hand nor cutout seams show.
        let sampleY = y - dy;
        if (y < movedUpper) sampleY = top + (y - top) * (upperCore - top) / (movedUpper - top);
        if (y > movedLower) sampleY = bottom - (bottom - y) * (bottom - lowerCore) / (bottom - movedLower);
        const edge = Math.min((sampleY - top) / (upperCore - top), (bottom - sampleY) / (bottom - lowerCore));
        const sx = clamp(col - slide * along * smoothstep(edge) * scale, 0, width - 1);
        const sy = clamp((sampleY - patch.top) * scale, 0, height - 1);
        const ix = Math.floor(sx);
        const iy = Math.floor(sy);
        const fx = sx - ix;
        const fy = sy - iy;
        const a = (iy * width + ix) * 4;
        const b = ix < width - 1 ? a + 4 : a;
        const rowOffset = iy < height - 1 ? width * 4 : 0;
        for (let channel = 0; channel < 3; channel++) {
          const start = a + channel;
          const end = b + channel;
          const above = pixels[start] + fx * (pixels[end] - pixels[start]);
          const below = pixels[start + rowOffset] + fx * (pixels[end + rowOffset] - pixels[start + rowOffset]);
          data[target + channel] = above + fy * (below - above);
        }
        data[target + 3] = Math.round(255 * smoothstep(edge * 3));
      }
    }
    return output;
  }

  function createWaveBand(left, top, width, height) {
    const scale = area.scale;
    const band = {
      x: Math.round(left * scale),
      y: Math.round(top * scale),
      width: Math.round(width * scale),
      height: Math.round(height * scale)
    };
    const layer = document.createElement('canvas');
    layer.width = band.width;
    layer.height = band.height;
    const mask = layer.cloneNode();
    const maskContext = mask.getContext('2d');

    // Feather the sampling area into the original chalkboard.
    const horizontal = maskContext.createLinearGradient(0, 0, band.width, 0);
    const vertical = maskContext.createLinearGradient(0, 0, 0, band.height);
    for (const [gradient, fade] of [[horizontal, 10 / width], [vertical, 9 / height]]) {
      gradient.addColorStop(0, 'transparent');
      gradient.addColorStop(fade, '#000');
      gradient.addColorStop(1 - fade, '#000');
      gradient.addColorStop(1, 'transparent');
    }
    maskContext.fillStyle = horizontal;
    maskContext.fillRect(0, 0, band.width, band.height);
    maskContext.globalCompositeOperation = 'destination-in';
    maskContext.fillStyle = vertical;
    maskContext.fillRect(0, 0, band.width, band.height);
    return { ...band, layer, mask, context: layer.getContext('2d') };
  }

  function prepareWaves() {
    const overlay = document.createElement('canvas');
    overlay.width = canvas.width;
    overlay.height = canvas.height;
    overlay.hidden = true;
    overlay.setAttribute('aria-hidden', 'true');
    const bands = [
      createWaveBand(352, 44, 235, 80),
      createWaveBand(367, 124, 309, 57)
    ];
    figure.append(overlay);
    return { overlay, context: overlay.getContext('2d'), bands };
  }

  function drawWaves(time) {
    const idle = time - lastHandChange;
    if (idle >= 240) {
      stopWaves();
      return;
    }

    const elapsed = time - waveStart;
    const strength = 1.3 * smoothstep(elapsed / 60) * (1 - smoothstep((idle - 28) / 212));
    const phase = elapsed * 0.022;
    const strip = Math.max(1, Math.round(3 * area.scale));
    waves.context.clearRect(0, 0, waves.overlay.width, waves.overlay.height);
    waves.bands.forEach((band, index) => {
      const surface = band.context;
      for (let offset = 0; offset < band.width; offset += strip) {
        const width = Math.min(strip, band.width - offset);
        const position = offset / area.scale;
        const shift = strength * (0.72 * Math.sin(phase - position / 44 + index * 0.9)
          + 0.28 * Math.sin(phase * 0.65 + position / 38));
        surface.drawImage(sourceCanvas, band.x + offset, band.y - shift * area.scale,
          width, band.height, offset, 0, width, band.height);
      }
      surface.globalCompositeOperation = 'destination-in';
      surface.drawImage(band.mask, 0, 0);
      surface.globalCompositeOperation = 'source-over';
      waves.context.drawImage(band.layer, band.x, band.y);
    });
    waves.overlay.hidden = false;
    waveFrame = requestAnimationFrame(drawWaves);
  }

  function moveWaves() {
    waves ??= prepareWaves();
    lastHandChange = performance.now();
    if (waveFrame === null) {
      waveStart = lastHandChange;
      waveFrame = requestAnimationFrame(drawWaves);
    }
  }

  function stopWaves() {
    if (waveFrame !== null) cancelAnimationFrame(waveFrame);
    waveFrame = null;
    if (waves) waves.overlay.hidden = true;
  }

  function paint(pose) {
    if (pose === paintedFrame) return;
    if (!frames.has(pose)) frames.set(pose, makeFrame(pose));
    context.putImageData(frames.get(pose), area.x, area.y);
    canvas.hidden = false;
    paintedFrame = pose;
    moveWaves();
  }

  function stop() {
    paintedFrame = null;
    canvas.hidden = true;
    stopWaves();
  }

  figure.addEventListener('pointermove', (event) => {
    if (reducedMotion.matches || event.pointerType === 'touch' || !photo.complete || !photo.naturalWidth) return;
    const [x, y] = getPhotoPoint(event);
    if (!context) {
      if (x < patch.left || x > patch.right || y < patch.top || y > patch.bottom) return;
      if (!prepareImage()) return;
    }
    if (!context.isPointInPath(arm, x, y)) {
      stop();
      return;
    }

    const pose = Math.round(clamp((x - 307) / (535 - 307) * 10 - 5, -5, 5));
    paint(pose);
  });

  figure.addEventListener('pointerleave', stop);
  figure.addEventListener('pointercancel', stop);
  photo.addEventListener('load', () => {
    if (photo.currentSrc === imageUrl) return;
    stop();
    context = null;
    waves?.overlay.remove();
    waves = null;
    frames.clear();
  });
  reducedMotion.addEventListener('change', stop);
  window.addEventListener('blur', stop);
})();
