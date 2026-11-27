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

  let context, source, area, position, frameTimer;
  let lastMove = 0;
  let paintedFrame = null;
  let returning = false;
  const frames = new Map();

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function smoothstep(value) {
    const t = clamp(value, 0, 1);
    return t * t * (3 - 2 * t);
  }

  function prepareImage() {
    try {
      canvas.width = photo.naturalWidth;
      canvas.height = photo.naturalHeight;
      const scale = canvas.width / photoWidth;
      area = {
        x: Math.round(patch.left * scale),
        y: Math.round(patch.top * scale),
        width: Math.round((patch.right - patch.left) * scale),
        height: Math.round((patch.bottom - patch.top) * scale),
        scale
      };
      context = canvas.getContext('2d', { willReadFrequently: true });
      context.drawImage(photo, 0, 0);
      source = context.getImageData(area.x, area.y, area.width, area.height);
      context.clearRect(0, 0, canvas.width, canvas.height);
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

  function makeFrame(pose, amount) {
    const { width, height, scale } = area;
    const pixels = source.data;
    const output = context.createImageData(width, height);
    const data = output.data;
    data.set(pixels);
    const slide = pose * 3.4 * amount;
    const lift = (-19 + 0.32 * pose ** 2 + pose * 0.36) * amount;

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
        data[target + 3] = 255;
      }
    }
    return output;
  }

  function paint(pose, amount = 1) {
    const key = `${pose}:${amount}`;
    if (!frames.has(key)) frames.set(key, makeFrame(pose, amount));
    context.putImageData(frames.get(key), area.x, area.y);
    canvas.hidden = false;
  }

  function stop() {
    clearInterval(frameTimer);
    frameTimer = undefined;
    position = undefined;
    paintedFrame = null;
    returning = false;
    canvas.hidden = true;
  }

  function tick() {
    if (position === undefined) {
      if (!returning && paintedFrame !== null) {
        returning = true;
        paint(paintedFrame, 0.5);
      } else {
        stop();
      }
      return;
    }

    const elapsed = performance.now() - lastMove;
    const idle = elapsed > 260 ? 1.45 * Math.sin((elapsed - 260) / 230) : 0;
    const target = Math.round(clamp(position + idle, -5, 5));
    const next = paintedFrame === null
      ? target
      : paintedFrame + clamp(target - paintedFrame, -2, 2);
    if (next !== paintedFrame || returning) paint(next);
    paintedFrame = next;
    returning = false;
  }

  figure.addEventListener('pointermove', (event) => {
    if (reducedMotion.matches || event.pointerType === 'touch' || !photo.naturalWidth) return;
    const [x, y] = getPhotoPoint(event);
    if (!context) {
      if (x < patch.left || x > patch.right || y < patch.top || y > patch.bottom) return;
      if (!prepareImage()) return;
    }
    if (!context.isPointInPath(arm, x, y)) {
      position = undefined;
      return;
    }

    position = clamp((x - 307) / (535 - 307) * 10 - 5, -5, 5);
    lastMove = performance.now();
    if (frameTimer === undefined) {
      tick();
      frameTimer = setInterval(tick, 85);
    }
  });

  figure.addEventListener('pointerleave', () => { position = undefined; });
  figure.addEventListener('pointercancel', stop);
  reducedMotion.addEventListener('change', stop);
  window.addEventListener('blur', stop);
})();
