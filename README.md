# TankHop

TankHop is a small browser aquarium shared by neighboring browser windows. Open the app in two or more windows and arrange them side by side: fish swim through a shared desktop-sized tank and appear in whichever window contains their position.

The app is built with Vite and vanilla JavaScript. It uses the Canvas API, `BroadcastChannel`, and `requestAnimationFrame`. There is no backend or runtime library dependency.

## Requirements and setup

- Node.js 18 or newer
- A modern browser with `BroadcastChannel`, Canvas, and `ResizeObserver` support

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. To create a production build, run `npm run build`; preview it with `npm run preview`.

## How to demo

1. Open the same local URL in two or three **separate browser windows** (not just tabs).
2. Place the windows side by side. Slightly overlap them if the browser reports small gaps between their screen positions.
3. Watch fish cross the visible window edges. Move or resize a window to see the shared tank layout update.
4. Click the water to sprinkle food. Change fish count, swim speed, or day/night mode in any window; the settings are shared.
5. Check each window's status panel and window map for its ID, leader status, local fish count, and connected-window count.

TankHop communicates between windows on the same origin. It does not save the tank state: if every app window is closed, a later session starts a new school of fish.

## System architecture

```text
                         BroadcastChannel: tankhop-v1
                    heartbeats, settings, food, snapshots
              ┌────────────────────────────────────────────┐
              │                                            │
        ┌─────▼──────┐                               ┌─────▼──────┐
        │ Window A   │                               │ Window B   │
        │            │                               │            │
        │ channel.js │◄──── leader election ────────►│ channel.js │
        │ main.js    │                               │ main.js    │
        │            │     leader only               │            │
        │ physics.js │────── fish state ────────────►│ render.js  │
        │ render.js  │                               │ ui.js      │
        │ ui.js      │◄──── settings / food ─────────│            │
        └────────────┘                               └────────────┘
```

### Modules

| File | Responsibility |
| --- | --- |
| `src/main.js` | Bootstraps the channel, election, renderer, controls, HUD, and animation loop. It routes shared messages and keeps the latest fish state. |
| `src/channel.js` | Creates a unique window ID, broadcasts bounds every 100 ms, tracks live windows, removes silent windows after one second, and transports app messages. |
| `src/leader.js` | Elects the lexicographically lowest live window ID. On a leadership change, the previous leader hands its latest state to the new leader when possible. |
| `src/physics.js` | Creates and advances fish in global coordinates. It handles wandering, food-seeking, fish-count changes, and bouncing off the outer tank bounds. |
| `src/render.js` | Draws the water, bubbles, food, and procedural fish on a high-DPI canvas. It converts global positions into the current window's local coordinates. |
| `src/ui.js` | Connects the fish-count and speed sliders and the day/night control to the shared settings flow. |
| `index.html`, `style.css` | Provide the page structure and responsive visual styling. |

### Global coordinates

Every window reports its desktop position and viewport size:

- `x` is `window.screenX`.
- `y` is `window.screenY + (window.outerHeight - window.innerHeight)`, accounting for browser chrome above the page.
- `width` and `height` are `window.innerWidth` and `window.innerHeight`.

The tank is the bounding rectangle around all registered window rectangles. The leader simulates fish in this shared coordinate space. A renderer maps a fish to its canvas with `localX = fish.x - window.x` and `localY = fish.y - window.y`, and draws it only when it intersects that window's viewport. If windows are separated by a gap, that gap is still inside the bounding rectangle; a fish there will be temporarily invisible.

## Runtime workflow

1. **Register windows.** Each page creates a UUID and joins the `tankhop-v1` `BroadcastChannel`. Every 100 ms it advertises its current bounds. A graceful close sends a leave message; otherwise peers expire a window after one second without a heartbeat.
2. **Choose a leader.** All live window IDs are sorted, and the lowest ID leads. When a leader leaves or times out, the next live window takes over. Open peers retain recent snapshots, and a departing leader sends a final state handoff when it can.
3. **Simulate once.** Only the leader runs fish physics. It uses the current combined window bounds for edge bounces, steers fish with a gentle wander, and assigns each food pellet to its nearest fish.
4. **Share state.** The leader broadcasts fish, food, and settings about 30 times per second. New windows request a snapshot; non-leaders do not advance the simulation.
5. **Render locally.** Every window interpolates between received fish positions and draws the fish that intersect its own viewport. Canvas backing dimensions are scaled by `devicePixelRatio` for sharper rendering.
6. **Share interactions.** A click in the app water is translated into a global food position and sent to the leader. Slider and theme changes are sent to the leader as settings; the leader applies them and publishes the updated state.
7. **Track layout changes.** Moving or resizing a window changes its next heartbeat. The tank bounds and window map update from the new rectangles, so fish may enter or leave a particular window naturally.

## License

TankHop is licensed under the MIT License. See [`LICENSE`](./LICENSE) for the full license text.
