// Neon Breaker — keyboard and pointer state for the browser shell.
// The world only ever sees { axis, targetX, launch }; this module turns
// real keys and the mouse into that shape. Pointer x arrives in field
// coordinates (the shell converts from client pixels).

export function createInput() {
  const keys = new Set();
  const input = {
    pointerX: null,
    launchQueued: false,
    startQueued: false,
    pauseQueued: false,
    muteQueued: false,

    attach(canvas) {
      window.addEventListener('keydown', (e) => {
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
        if (e.repeat) return;
        keys.add(e.code);
        if (e.code === 'Space' || e.code === 'ArrowUp') {
          input.launchQueued = true;
          input.startQueued = true;
        }
        if (e.code === 'Enter') input.startQueued = true;
        if (e.code === 'KeyP' || e.code === 'Escape') input.pauseQueued = true;
        if (e.code === 'KeyM') input.muteQueued = true;
      });
      window.addEventListener('keyup', (e) => keys.delete(e.code));
      window.addEventListener('blur', () => keys.clear());
      canvas.addEventListener('pointermove', (e) => {
        const rect = canvas.getBoundingClientRect();
        input.pointerX = ((e.clientX - rect.left) / rect.width) * 1280;
      });
      canvas.addEventListener('pointerdown', (e) => {
        const rect = canvas.getBoundingClientRect();
        input.pointerX = ((e.clientX - rect.left) / rect.width) * 1280;
        input.launchQueued = true;
        input.startQueued = true;
      });
    },

    /** The movement axis from held keys: -1 left, +1 right, 0 still. */
    axis() {
      let a = 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) a -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) a += 1;
      return a;
    },

    /** Consume one queued edge-triggered flag (launch/start/pause/mute). */
    take(name) {
      const v = input[name] === true;
      input[name] = false;
      return v;
    },
  };
  return input;
}
