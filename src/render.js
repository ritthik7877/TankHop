export class TankRenderer {
  constructor(canvas, channel) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    this.channel = channel;
    this.bubbles = Array.from({ length: 28 }, () => ({
      x: Math.random(),
      y: Math.random(),
      radius: 1 + Math.random() * 3,
      speed: 0.012 + Math.random() * 0.025,
      alpha: 0.08 + Math.random() * 0.2,
    }));
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.resizeHandler = () => this.resize();
    window.addEventListener('resize', this.resizeHandler);
    this.resize();
  }

  destroy() {
    this.resizeObserver.disconnect();
    window.removeEventListener('resize', this.resizeHandler);
  }

  resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  draw(state, now) {
    const ctx = this.context;
    const width = window.innerWidth;
    const height = window.innerHeight;
    const bounds = this.channel.bounds;
    const dark = state.night;
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, dark ? '#101d3c' : '#0b4961');
    gradient.addColorStop(1, dark ? '#202756' : '#08798a');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    this.bubbles.forEach((bubble) => {
      bubble.y -= bubble.speed / 60;
      if (bubble.y < -0.02) bubble.y = 1.02;
      ctx.beginPath();
      ctx.arc(bubble.x * width, bubble.y * height, bubble.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(204, 247, 239, ${bubble.alpha})`;
      ctx.fill();
    });

    for (const snack of state.food) {
      const x = snack.x - bounds.x;
      const y = snack.y - bounds.y;
      if (x < -20 || x > width + 20 || y < -20 || y > height + 20) continue;
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#ffdb91';
      ctx.shadowColor = '#ffdb91';
      ctx.shadowBlur = 12;
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    for (const fish of state.fish) {
      const x = fish.x - bounds.x;
      const y = fish.y - bounds.y;
      if (x < -fish.size * 2 || x > width + fish.size * 2 || y < -fish.size * 2 || y > height + fish.size * 2) continue;
      this.drawFish(ctx, fish, x, y, now);
    }
  }

  drawFish(ctx, fish, x, y, now) {
    const size = fish.size;
    const direction = fish.vx < 0 ? -1 : 1;
    const flap = Math.sin(now / 120 + fish.phase) * 0.35;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(direction, 1);
    ctx.fillStyle = fish.color;
    ctx.globalAlpha = 0.95;
    ctx.beginPath();
    ctx.moveTo(-size * 0.65, 0);
    ctx.lineTo(-size * (1.25 + flap), -size * 0.62);
    ctx.lineTo(-size * (1.25 - flap), size * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, 0, size, size * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5fbec';
    ctx.beginPath();
    ctx.arc(size * 0.57, -size * 0.12, Math.max(1.4, size * 0.12), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#173347';
    ctx.beginPath();
    ctx.arc(size * 0.61, -size * 0.12, Math.max(0.7, size * 0.055), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
