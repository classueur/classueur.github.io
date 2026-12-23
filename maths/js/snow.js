(() => {
  const canvas = document.getElementById('snow');
  const ctx = canvas.getContext('2d');
  const button = document.getElementById('snow-switch');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let width, height, flakes, frame, last, active;
  function resize() {
    width = innerWidth;
    height = innerHeight;
    const scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = width * scale;
    canvas.height = height * scale;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    flakes = Array.from({length: Math.min(115, Math.ceil(width * height / 10500))}, () => ({
      x: Math.random() * width, y: Math.random() * height,
      r: 0.9 + Math.random() * 1.9, phase: Math.random() * Math.PI * 2
    }));
  }
  function draw(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = 'white';
    ctx.strokeStyle = 'rgba(86,143,190,.48)';
    ctx.lineWidth = 0.85;
    for (const f of flakes) {
      f.y += (13 + 13 * f.r) * dt;
      f.x += (5 + 13 * Math.sin(now / 1700 + f.phase)) * dt;
      if (f.y > height + 4) { f.y = -4; f.x = Math.random() * width; }
      if (f.x > width + 4) f.x = -4;
      if (f.x < -4) f.x = width + 4;
      ctx.globalAlpha = 0.35 + f.r * 0.17;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    frame = requestAnimationFrame(draw);
  }
  function update() {
    cancelAnimationFrame(frame);
    canvas.hidden = !active;
    button.setAttribute('aria-pressed', String(active));
    button.title = active ? 'Turn off snow' : 'Turn on snow';
    if (active && !document.hidden) {
      last = performance.now();
      frame = requestAnimationFrame(draw);
    }
  }
  resize();
  active = !motion.matches;
  button.hidden = false;
  button.addEventListener('click', () => { active = !active; update(); });
  motion.addEventListener('change', () => { active = !motion.matches; update(); });
  document.addEventListener('visibilitychange', update);
  window.addEventListener('resize', resize);
  update();
})();
