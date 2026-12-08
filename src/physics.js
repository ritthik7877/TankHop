const TAU = Math.PI * 2;
const DEFAULT_COUNT = 8;
const DEFAULT_SPEED = 1;

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function makeFish(bounds, index) {
  const colors = ['#ffbd78', '#88e6c0', '#f28c91', '#9cafff', '#f4df87', '#87d9e8'];
  const angle = randomBetween(0, TAU);
  const speed = randomBetween(28, 62);
  return {
    id: `${Date.now().toString(36)}-${index}-${Math.random().toString(36).slice(2, 7)}`,
    x: randomBetween(bounds.x + 30, bounds.x + Math.max(31, bounds.width - 30)),
    y: randomBetween(bounds.y + 30, bounds.y + Math.max(31, bounds.height - 30)),
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed * 0.55,
    size: randomBetween(12, 21),
    color: colors[Math.floor(Math.random() * colors.length)],
    phase: randomBetween(0, TAU),
  };
}

export function createInitialState(bounds) {
  return {
    fish: Array.from({ length: DEFAULT_COUNT }, (_, index) => makeFish(bounds, index)),
    food: [],
    count: DEFAULT_COUNT,
    speed: DEFAULT_SPEED,
    night: false,
    updatedAt: Date.now(),
  };
}

export function resizeFish(state, count, bounds) {
  const fish = state.fish.slice(0, count);
  while (fish.length < count) fish.push(makeFish(bounds, fish.length));
  return { ...state, fish, count };
}

export function simulate(state, dt, windows) {
  if (!windows.length) return state;
  const left = Math.min(...windows.map((entry) => entry.bounds.x));
  const top = Math.min(...windows.map((entry) => entry.bounds.y));
  const right = Math.max(...windows.map((entry) => entry.bounds.x + entry.bounds.width));
  const bottom = Math.max(...windows.map((entry) => entry.bounds.y + entry.bounds.height));
  const width = Math.max(1, right - left);
  const height = Math.max(1, bottom - top);
  const step = Math.min(dt, 0.05) * state.speed;
  const food = state.food.filter((snack) => snack.expiresAt > Date.now());
  const assignedFood = food.map((snack) => ({
    ...snack,
    nearestFishId: state.fish.reduce((nearest, item) => {
      const distance = Math.hypot(item.x - snack.x, item.y - snack.y);
      return !nearest || distance < nearest.distance ? { id: item.id, distance } : nearest;
    }, null)?.id,
  }));

  const fish = state.fish.map((item) => {
    let { x, y, vx, vy } = item;
    const snack = assignedFood.reduce((nearest, candidate) => {
      if (candidate.nearestFishId !== item.id) return nearest;
      const distance = Math.hypot(candidate.x - x, candidate.y - y);
      return !nearest || distance < nearest.distance ? { candidate, distance } : nearest;
    }, null);
    if (snack && snack.distance < 440) {
      const dx = snack.candidate.x - x;
      const dy = snack.candidate.y - y;
      const length = Math.max(1, Math.hypot(dx, dy));
      vx += (dx / length * 72 - vx) * Math.min(1, step * 0.65);
      vy += (dy / length * 72 - vy) * Math.min(1, step * 0.65);
    } else {
      const turn = Math.sin(Date.now() / 1700 + item.phase) * 0.5;
      const targetAngle = Math.atan2(vy, vx) + turn * step;
      vx += (Math.cos(targetAngle) * 48 - vx) * Math.min(1, step * 0.12);
      vy += (Math.sin(targetAngle) * 30 - vy) * Math.min(1, step * 0.12);
    }

    x += vx * step;
    y += vy * step;
    const pad = item.size;
    if (x < left + pad) { x = left + pad; vx = Math.abs(vx); }
    if (x > right - pad) { x = right - pad; vx = -Math.abs(vx); }
    if (y < top + pad) { y = top + pad; vy = Math.abs(vy); }
    if (y > bottom - pad) { y = bottom - pad; vy = -Math.abs(vy); }
    return { ...item, x, y, vx, vy };
  });

  const remainingFood = food.filter((snack) => !fish.some((item) => Math.hypot(item.x - snack.x, item.y - snack.y) < 14));
  return { ...state, fish, food: remainingFood, updatedAt: Date.now() };
}
