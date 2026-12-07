// Ember Coast Cup — keyboard + mouse input, one clear job: turn raw events
// into the game's verbs (move axis, pass, shoot, through ball, sprint).
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressedKeys = new Set();
    this.mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
    this.anyGesture = false;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!e.repeat) this.pressedKeys.add(e.key.toLowerCase());
      this.keys.add(e.key.toLowerCase());
      this.anyGesture = true;
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    });
    canvas.addEventListener('pointerdown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
      this.mouse.clicked = true;
      this.mouse.clickX = this.mouse.x;
      this.mouse.clickY = this.mouse.y;
      this.anyGesture = true;
    });
  }

  /** -1..1 movement axis from WASD or arrow keys. */
  axis() {
    let x = 0;
    let y = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.SQRT2;
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  get sprint() {
    return this.keys.has('shift');
  }

  /** True once per physical key press; call after reading each frame. */
  pressed(key) {
    return this.pressedKeys.has(key);
  }

  get passPressed() {
    return this.pressed('x') || this.pressed('k');
  }

  get shootPressed() {
    return this.pressed(' ') || this.pressed('c') || this.pressed('j');
  }

  get throughPressed() {
    return this.pressed('z') || this.pressed('l');
  }

  get confirmPressed() {
    return this.pressed('enter') || this.mouse.clicked;
  }

  /** Consume the edge-triggered state at the end of each frame. */
  endFrame() {
    this.pressedKeys.clear();
    this.mouse.clicked = false;
  }
}
