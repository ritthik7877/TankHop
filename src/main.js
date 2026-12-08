import '../style.css';
import { TankChannel } from './channel.js';
import { LeaderElection } from './leader.js';
import { createInitialState, resizeFish, simulate } from './physics.js';
import { TankRenderer } from './render.js';
import { setupUI } from './ui.js';

const channel = new TankChannel();
const election = new LeaderElection(channel);
const renderer = new TankRenderer(document.querySelector('#tank'), channel);
let state = null;
let previousState = null;
let receivedAt = performance.now();
let lastFrame = performance.now();
let lastBroadcast = 0;
let frameId = 0;
let lastHudFishCount = -1;
let leadershipTimeout = 0;
const BROADCAST_INTERVAL = 1000 / 30;

const windowMap = document.querySelector('#window-map');
const windowId = document.querySelector('#window-id');
const windowCount = document.querySelector('#window-count');
const localFishCount = document.querySelector('#local-fish-count');
const debugStatus = document.querySelector('#debug-status');
const leaderBadge = document.querySelector('#leader-badge');

windowId.textContent = channel.id.slice(0, 8).toUpperCase();

function renderWindowMap() {
  const windows = channel.entries;
  const left = Math.min(...windows.map((entry) => entry.bounds.x));
  const top = Math.min(...windows.map((entry) => entry.bounds.y));
  const right = Math.max(...windows.map((entry) => entry.bounds.x + entry.bounds.width));
  const bottom = Math.max(...windows.map((entry) => entry.bounds.y + entry.bounds.height));
  const width = Math.max(1, right - left);
  const height = Math.max(1, bottom - top);
  const scale = Math.min((windowMap.clientWidth - 8) / width, (windowMap.clientHeight - 8) / height);
  windowCount.innerHTML = `${windows.length} <small>${windows.length === 1 ? 'window' : 'windows'}</small>`;
  debugStatus.textContent = windows.length > 1 ? 'TANK SPANS WINDOWS' : 'OPEN ANOTHER WINDOW';
  windowMap.replaceChildren(...windows.map((entry) => {
    const tile = document.createElement('div');
    tile.className = `window-tile${entry.id === channel.id ? ' current' : ''}`;
    tile.textContent = entry.id === channel.id ? 'YOU' : entry.id.slice(0, 4).toUpperCase();
    tile.title = `${entry.id.slice(0, 8)} · ${Math.round(entry.bounds.width)} × ${Math.round(entry.bounds.height)}`;
    tile.style.left = `${4 + (entry.bounds.x - left) * scale}px`;
    tile.style.top = `${4 + (entry.bounds.y - top) * scale}px`;
    tile.style.width = `${Math.max(28, entry.bounds.width * scale)}px`;
    tile.style.height = `${Math.max(24, entry.bounds.height * scale)}px`;
    return tile;
  }));
  leaderBadge.hidden = !election.isLeader;
}

function updateFishHud() {
  const bounds = channel.bounds;
  const fishCount = state ? state.fish.filter((fish) =>
    fish.x >= bounds.x && fish.x <= bounds.x + bounds.width && fish.y >= bounds.y && fish.y <= bounds.y + bounds.height,
  ).length : 0;
  if (fishCount !== lastHudFishCount) {
    localFishCount.innerHTML = `${fishCount} <small>fish</small>`;
    lastHudFishCount = fishCount;
  }
}

function applySettings(settings) {
  if (!state) return;
  if (typeof settings.count === 'number') {
    const count = Math.max(1, Math.min(24, Math.round(settings.count)));
    state = resizeFish(state, count, channel.bounds);
  }
  if (typeof settings.speed === 'number') state = { ...state, speed: Math.max(0.4, Math.min(2.4, settings.speed)) };
  if (typeof settings.night === 'boolean') state = { ...state, night: settings.night };
}

function publishState() {
  if (election.isLeader && state) channel.send('state', { state });
}

const ui = setupUI(
  (settings, remote = false) => {
    if (!remote && !election.isLeader) {
      channel.send('settings', { settings });
      return;
    }
    if (!state) return;
    applySettings(settings);
    ui.applySettings(state);
    publishState();
  },
);

function updateHudAndSettings() {
  if (state) {
    ui.applySettings(state);
    updateFishHud();
  }
}

channel.addEventListener('windowschange', renderWindowMap);
election.addEventListener('change', () => {
  if (election.isLeader) {
    if (state) publishState();
    else leadershipTimeout = window.setTimeout(() => {
      if (election.isLeader && !state) {
        state = createInitialState(channel.bounds);
        publishState();
        updateHudAndSettings();
      }
    }, 250);
  } else {
    if (state) channel.send('handoff', { target: election.leaderId, state });
    channel.send('join');
  }
  renderWindowMap();
  updateHudAndSettings();
});

channel.addEventListener('packet', (event) => {
  const message = event.detail;
  if (message.type === 'join' && election.isLeader) publishState();
  if (message.type === 'food' && election.isLeader && state) {
    state = { ...state, food: [...state.food, message.food] };
  }
  if (message.type === 'settings' && election.isLeader) {
    applySettings(message.settings);
    ui.applySettings(state);
    publishState();
  }
  if (message.type === 'handoff' && election.isLeader && message.target === channel.id) {
    state = message.state;
    publishState();
    updateHudAndSettings();
  }
  if (message.type === 'state' && message.sender === election.leaderId && !election.isLeader) {
    previousState = state;
    state = message.state;
    receivedAt = performance.now();
    updateHudAndSettings();
  }
});

document.querySelector('#app').addEventListener('click', (event) => {
  if (event.target.closest('button, a, input')) return;
  const bounds = channel.bounds;
  const food = {
    id: `${channel.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    x: bounds.x + event.clientX,
    y: bounds.y + event.clientY,
    expiresAt: Date.now() + 12000,
  };
  if (election.isLeader) {
    state = { ...state, food: [...state.food, food] };
    publishState();
  } else channel.send('food', { food });
});

function animationFrame(now) {
  const elapsed = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  if (election.isLeader) {
    if (!state) state = createInitialState(channel.bounds);
    state = simulate(state, elapsed, channel.entries);
    if (now - lastBroadcast >= BROADCAST_INTERVAL) {
      publishState();
      lastBroadcast = now;
    }
  }
  if (state) {
    const interpolation = Math.min(1, (now - receivedAt) / BROADCAST_INTERVAL);
    const visualState = previousState && !election.isLeader
      ? { ...state, fish: state.fish.map((fish, index) => {
        const before = previousState.fish[index];
        if (!before || before.id !== fish.id) return fish;
        return {
          ...fish,
          x: before.x + (fish.x - before.x) * interpolation,
          y: before.y + (fish.y - before.y) * interpolation,
        };
      }) }
      : state;
    renderer.draw(visualState, now);
    if (!election.isLeader && interpolation >= 1) previousState = null;
    updateFishHud();
  }
  frameId = requestAnimationFrame(animationFrame);
}

channel.send('join');
renderWindowMap();
frameId = requestAnimationFrame(animationFrame);

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    window.clearTimeout(leadershipTimeout);
    cancelAnimationFrame(frameId);
    renderer.destroy();
    channel.destroy();
  });
}
