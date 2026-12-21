// Two bundles of curves, one per request. Pin each INSERT label to its center line.
const canvas = document.querySelector('.threads canvas');
const ctx = canvas.getContext('2d');

function drawPaths() {
  const { width, height } = canvas.getBoundingClientRect();
  const scale = Math.min(window.devicePixelRatio, 2);
  canvas.width = width * scale;
  canvas.height = height * scale;
  ctx.scale(canvas.width / 720, canvas.height / 500);

  const { PI, sin, cos } = Math;
  for (const lane of [0, 1]) {
    const color = lane ? '#eeeae1' : '#ff5930';
    ctx.strokeStyle = color;
    ctx.lineWidth = 0.92;
    ctx.globalAlpha = 0.85;
    for (let line = 0; line < 60; line++) {
      const offset = (line / 59) - 0.5;
      ctx.beginPath();
      for (let i = 0; i <= 240; i++) {
        const t = i / 240;
        const angle = t * PI * 2;
        const swell = sin(PI * t) ** 2;
        const x = t * 720 + offset * 95 * sin(angle * 2);
        const y = 250 + (lane ? -1 : 1) * (50 + swell * 97) * cos(angle + 0.3)
          + offset * (10 + 174 * swell) * cos(2 * angle + lane + 0.4);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
}
new ResizeObserver(drawPaths).observe(canvas);
