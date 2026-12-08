const CHANNEL_NAME = 'tankhop-v1';
const HEARTBEAT_MS = 100;
const WINDOW_TIMEOUT_MS = 1000;

function sameBounds(first, second) {
  return first && second
    && first.x === second.x
    && first.y === second.y
    && first.width === second.width
    && first.height === second.height
    && first.chromeOffset === second.chromeOffset;
}

function getWindowBounds() {
  const chromeOffset = Math.max(0, window.outerHeight - window.innerHeight);
  return {
    x: window.screenX,
    y: window.screenY + chromeOffset,
    width: window.innerWidth,
    height: window.innerHeight,
    chromeOffset,
  };
}

export class TankChannel extends EventTarget {
  constructor() {
    super();
    this.id = crypto.randomUUID();
    this.windows = new Map();
    this.channel = new BroadcastChannel(CHANNEL_NAME);
    this.channel.addEventListener('message', (event) => this.receive(event.data));
    this.updateSelf();
    this.heartbeat = window.setInterval(() => {
      this.updateSelf();
      this.channel.postMessage({ type: 'heartbeat', id: this.id, bounds: getWindowBounds(), sentAt: Date.now() });
      this.pruneWindows();
    }, HEARTBEAT_MS);
    window.addEventListener('beforeunload', () => {
      this.destroy();
    }, { once: true });
  }

  updateSelf() {
    const bounds = getWindowBounds();
    const previous = this.windows.get(this.id);
    this.windows.set(this.id, { id: this.id, bounds, seenAt: Date.now() });
    if (!previous || !sameBounds(previous.bounds, bounds)) this.dispatchEvent(new Event('windowschange'));
  }

  receive(message) {
    if (!message || message.id === this.id || message.sender === this.id) return;
    if (message.type === 'heartbeat') {
      const previous = this.windows.get(message.id);
      this.windows.set(message.id, { id: message.id, bounds: message.bounds, seenAt: Date.now() });
      if (!previous || !sameBounds(previous.bounds, message.bounds)) this.dispatchEvent(new Event('windowschange'));
    } else if (message.type === 'leave') {
      if (this.windows.delete(message.id)) this.dispatchEvent(new Event('windowschange'));
    } else {
      this.dispatchEvent(new CustomEvent('packet', { detail: message }));
    }
  }

  send(type, payload = {}) {
    this.channel.postMessage({ type, sender: this.id, ...payload });
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.channel.postMessage({ type: 'leave', id: this.id });
    window.clearInterval(this.heartbeat);
    this.channel.close();
  }

  pruneWindows() {
    const now = Date.now();
    let changed = false;
    for (const [id, entry] of this.windows) {
      if (id !== this.id && now - entry.seenAt > WINDOW_TIMEOUT_MS) {
        this.windows.delete(id);
        changed = true;
      }
    }
    if (changed) this.dispatchEvent(new Event('windowschange'));
  }

  get entries() {
    return [...this.windows.values()];
  }

  get bounds() {
    return this.windows.get(this.id).bounds;
  }
}
