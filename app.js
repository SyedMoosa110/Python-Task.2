// Clean, readable bouncing balls simulation using OOP
// - Ball class with draw() and update()
// - MovingBall extends Ball and adds acceleration
// - Array of balls (10-20 initial)
// - requestAnimationFrame loop
// - Click to add new ball, ball count shown

(() => {
  const canvas = document.getElementById('canvas');
  const ctx = canvas.getContext('2d');

  // High-DPI scaling (keeps canvas crisp)
  function resizeForDPR() {
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // Basic helpers
  const rand = (min, max) => Math.random() * (max - min) + min;
  const randInt = (min, max) => Math.floor(rand(min, max + 1));
  const randomHex = () => {
    // generate hex color code
    const letters = '0123456789ABCDEF';
    let c = '#';
    for (let i = 0; i < 6; i++) c += letters[Math.floor(Math.random() * 16)];
    return c;
  };

  // Ball class
  class Ball {
    constructor(x, y, radius = 16, color = null, velocityX = 0, velocityY = 0) {
      this.x = x;
      this.y = y;
      this.radius = radius;
      this.color = color || randomHex();
      this.velocityX = velocityX;
      this.velocityY = velocityY;
    }

    draw(ctx) {
      ctx.save();
      // subtle shadow
      ctx.shadowColor = this.color;
      ctx.shadowBlur = Math.max(4, this.radius / 3);
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      ctx.fillStyle = this.color;
      ctx.fill();
      ctx.lineWidth = Math.max(1, this.radius * 0.08);
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.stroke();
      ctx.closePath();
      ctx.restore();
    }

    update(bounds) {
      // Move
      this.x += this.velocityX;
      this.y += this.velocityY;

      // Wall collisions
      if (this.x + this.radius > bounds.width) {
        this.x = bounds.width - this.radius;
        this.velocityX = -Math.abs(this.velocityX);
      } else if (this.x - this.radius < 0) {
        this.x = this.radius;
        this.velocityX = Math.abs(this.velocityX);
      }

      if (this.y + this.radius > bounds.height) {
        this.y = bounds.height - this.radius;
        this.velocityY = -Math.abs(this.velocityY);
      } else if (this.y - this.radius < 0) {
        this.y = this.radius;
        this.velocityY = Math.abs(this.velocityY);
      }
    }

    // small helper so we can scale velocities easily
    applySpeedMultiplier(multiplier) {
      if (!multiplier || multiplier <= 0) return;
      this.velocityX *= multiplier;
      this.velocityY *= multiplier;
    }
  }

  // MovingBall extends Ball: adds acceleration (e.g., gravity)
  class MovingBall extends Ball {
    constructor(x, y, radius = 16, color = null, velocityX = 0, velocityY = 0, ax = 0, ay = 0.15) {
      super(x, y, radius, color, velocityX, velocityY);
      this.ax = ax; // horizontal acceleration
      this.ay = ay; // vertical acceleration (gravity-like)
    }

    update(bounds, options = { gravity: true }) {
      // Apply acceleration
      if (options.gravity) {
        this.velocityY += this.ay;
      }
      this.velocityX += this.ax;

      // call base update to move and collide with walls
      super.update(bounds);
    }
  }

  // Simulation state
  const balls = [];
  const MIN_BALLS = 10;
  // maxBalls is configurable via UI
  let maxBalls = 50;
  let speedMultiplier = 1; // global speed multiplier
  let rafId = null;
  let running = true;

  // Create N random balls (non-overlapping attempt)
  function createInitialBalls(n = 12) {
    let attempts = 0;
    // ensure we don't exceed user max
    const target = Math.min(n, Math.max(1, maxBalls));
    while (balls.length < target && attempts < n * 10) {
      const radius = rand(10, 28);
      const x = rand(radius, canvas.clientWidth - radius);
      const y = rand(radius, canvas.clientHeight - radius);
      const vx = rand(-3, 3);
      const vy = rand(-3, 3);
      const BallClass = Math.random() > 0.6 ? MovingBall : Ball;
      const b = new BallClass(x, y, radius, randomHex(), vx, vy);

      // naive overlap check
      const overlapping = balls.some(other => {
        const d = Math.hypot(other.x - b.x, other.y - b.y);
        return d < other.radius + b.radius + 2;
      });

      if (!overlapping) balls.push(b);
      attempts++;
      if (attempts > 1000) break; // safety
    }
  }

  // Add a new ball at (x,y)
  function addBallAt(x, y) {
    if (balls.length >= maxBalls) {
      // reached limit -> game over
      triggerGameOver();
      return;
    }
    const radius = rand(8, 26);
    const vx = rand(-4, 4) * speedMultiplier;
    const vy = rand(-4, 4) * speedMultiplier;
    const BallClass = Math.random() > 0.6 ? MovingBall : Ball;
    const b = new BallClass(x, y, radius, randomHex(), vx, vy);
    balls.push(b);
    updateCount();
    if (balls.length >= maxBalls) triggerGameOver();
  }

  function applySpeedMultiplier(newMultiplier) {
    if (!newMultiplier || newMultiplier <= 0) return;
    const ratio = newMultiplier / speedMultiplier;
    for (const b of balls) {
      b.velocityX *= ratio;
      b.velocityY *= ratio;
    }
    speedMultiplier = newMultiplier;
    document.getElementById('speedValue').textContent = `${speedMultiplier.toFixed(1)}×`;
  }

  function triggerGameOver() {
    running = false;
    if (rafId) cancelAnimationFrame(rafId);
    document.getElementById('overlay').classList.remove('hidden');
    document.getElementById('addBtn').disabled = true;
  }

  function restartSimulation() {
    // clear and reinitialize
    balls.length = 0;
    maxBalls = parseInt(document.getElementById('maxInput').value, 10) || 50;
    createInitialBalls(randInt(MIN_BALLS, Math.min(20, maxBalls)));
    updateCount();
    document.getElementById('overlay').classList.add('hidden');
    document.getElementById('addBtn').disabled = false;
    running = true;
    // resume loop
    rafId = requestAnimationFrame(loop);
  }

  // Ball count UI
  const countEl = document.getElementById('count');
  function updateCount() { countEl.textContent = `Balls: ${balls.length}`; }

  // Main loop
  function loop() {
    // clear
    ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);

    // update & draw
    const bounds = { width: canvas.clientWidth, height: canvas.clientHeight };
    // simple collision resolution between balls (elastic-ish)
    for (let i = 0; i < balls.length; i++) {
      for (let j = i + 1; j < balls.length; j++) {
        const a = balls[i];
        const b = balls[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.radius + b.radius;
        if (dist > 0 && dist < minDist) {
          // push them apart (naive positional resolution)
          const overlap = minDist - dist;
          const nx = dx / dist;
          const ny = dy / dist;
          a.x -= nx * overlap / 2;
          a.y -= ny * overlap / 2;
          b.x += nx * overlap / 2;
          b.y += ny * overlap / 2;

          // swap velocities along normal (basic elastic)
          const dvx = b.velocityX - a.velocityX;
          const dvy = b.velocityY - a.velocityY;
          const rel = dvx * nx + dvy * ny;
          if (rel < 0) {
            const impulse = rel * -1;
            a.velocityX -= impulse * nx;
            a.velocityY -= impulse * ny;
            b.velocityX += impulse * nx;
            b.velocityY += impulse * ny;
          }
        }
      }
    }

    // update each and draw
    for (let b of balls) {
      // For MovingBall we want gravity true; for Ball use no gravity option
      const opts = (b instanceof MovingBall) ? { gravity: true } : { gravity: false };
      b.update(bounds, opts);
      b.draw(ctx);
    }

    // schedule next frame only when running
    if (running) rafId = requestAnimationFrame(loop);
  }

  // Setup
  function init() {
    // set CSS size to canvas element size (so clientWidth/Height used above match)
    // The <canvas> element already has width/height attributes in HTML, but we also want
    // the CSS box to match the pixel size; we'll keep that simple.
    resizeForDPR();
    window.addEventListener('resize', () => {
      // Keep canvas crisp on resize
      // Make sure canvas CSS size stays the same as attributes (we depend on clientWidth/Height)
      resizeForDPR();
    });

    // read initial max from UI if present
    const maxInput = document.getElementById('maxInput');
    if (maxInput) maxBalls = parseInt(maxInput.value, 10) || maxBalls;
    createInitialBalls(randInt(MIN_BALLS, Math.min(20, maxBalls)));
    updateCount();

    // UI bindings
    document.getElementById('addBtn').addEventListener('click', () => {
      addBallAt(rand(30, canvas.clientWidth - 30), rand(30, canvas.clientHeight - 30));
      updateCount();
    });

    const speedRange = document.getElementById('speedRange');
    if (speedRange) {
      speedRange.addEventListener('input', (e) => {
        const v = parseFloat(e.target.value);
        applySpeedMultiplier(v);
      });
      // show initial value
      document.getElementById('speedValue').textContent = `${speedMultiplier.toFixed(1)}×`;
    }

    const maxEl = document.getElementById('maxInput');
    if (maxEl) {
      maxEl.addEventListener('change', (e) => {
        const v = parseInt(e.target.value, 10) || maxBalls;
        maxBalls = Math.max(1, v);
      });
    }

    const restartBtn = document.getElementById('restartBtn');
    if (restartBtn) restartBtn.addEventListener('click', restartSimulation);

    canvas.addEventListener('click', (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      addBallAt(x, y);
      updateCount();
    });

    // Start animation
    requestAnimationFrame(loop);
  }

  // Start
  init();
})();
