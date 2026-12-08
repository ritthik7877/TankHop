# TankHop

TankHop is a tiny browser aquarium shared by neighboring windows. It uses Vite, vanilla JavaScript, the Canvas API, `BroadcastChannel`, and `requestAnimationFrame`—no backend or runtime libraries.

## Setup

1. Install Node.js (18 or newer).
2. In this folder, run `npm install`.
3. Start the development server with `npm run dev`.
4. Open the local URL printed by Vite.

## How to demo

1. Open the same local URL in two browser windows (not just two tabs).
2. Place the windows side by side, with a little overlap if your browser reports slightly different screen positions.
3. Watch fish swim between the visible panes. Drag or resize a window to reshape the shared tank.
4. Click the water to drop shared food. Try the fish-count, speed, and day/night controls in either window.

The window map, connected-window count, fish count, and leader badge show each window's view of the shared tank.

## The global coordinate idea

Each window reports a rectangle in desktop screen coordinates: its `screenX` and `screenY` (with the browser-chrome height added to the top) plus its inner viewport width and height. Windows exchange those bounds over a `BroadcastChannel` heartbeat. The lowest live window ID becomes leader and advances the fish in that shared coordinate system; it broadcasts snapshots for the other windows to render. Each renderer subtracts its own rectangle's origin to convert a fish's global position into local canvas coordinates. Fish outside the local viewport are simply not drawn, so they appear to swim across the seam when adjacent windows are aligned.

The leader simulates the fish once, using the combined window bounds as the tank's outer edges. Peers keep the latest fish snapshot so leadership can move to another live window without intentionally restarting the school.
