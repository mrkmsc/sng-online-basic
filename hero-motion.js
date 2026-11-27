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

  let context, source, area;
  let paintedFrame = null;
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

  function makeFrame(pose) {
    const { width, height, scale } = area;
    const pixels = source.data;
    const output = context.createImageData(width, height);
    const data = output.data;
    data.set(pixels);
    const slide = pose * 3.4;
    const lift = -19 + 0.32 * pose ** 2 + pose * 0.36;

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

  function paint(pose) {
    if (pose === paintedFrame) return;
    if (!frames.has(pose)) frames.set(pose, makeFrame(pose));
    context.putImageData(frames.get(pose), area.x, area.y);
    canvas.hidden = false;
    paintedFrame = pose;
  }

  function stop() {
    paintedFrame = null;
    canvas.hidden = true;
  }

  figure.addEventListener('pointermove', (event) => {
    if (reducedMotion.matches || event.pointerType === 'touch' || !photo.naturalWidth) return;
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
  reducedMotion.addEventListener('change', stop);
  window.addEventListener('blur', stop);
})();
