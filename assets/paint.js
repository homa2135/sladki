const MAX_PARTICLES = 260;
const colors = ['#fff0a0', '#ffe340', '#ffc432', '#e89821'];
const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

export function createPaint(stage) {
  const trails = stage.querySelector('#paint-marks');
  const spray = stage.querySelector('#paint-spray');
  const marks = trails.getContext('2d');
  const fluid = spray.getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const events = new AbortController();
  const options = { signal: events.signal };
  const particles = [];
  const pool = Array.from({ length: MAX_PARTICLES }, () => ({}));
  let width = 0;
  let height = 0;
  let aim = { x: .5, y: .45 };
  let pointerId = null;
  let keyboard = false;
  let frame = 0;
  let previousTime = 0;
  let scheduledEmission = 0;

  function resize() {
    const nextWidth = stage.clientWidth;
    const nextHeight = stage.clientHeight;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const pixelWidth = Math.round(nextWidth * ratio);
    const pixelHeight = Math.round(nextHeight * ratio);
    if (!pixelWidth || !pixelHeight || (width === nextWidth && height === nextHeight &&
        trails.width === pixelWidth && trails.height === pixelHeight)) return;

    const preserved = document.createElement('canvas');
    const hasMarks = width > 0 && height > 0;
    if (hasMarks) {
      preserved.width = trails.width;
      preserved.height = trails.height;
      preserved.getContext('2d').drawImage(trails, 0, 0);
    }
    for (const drop of particles) {
      drop.x *= nextWidth / width;
      drop.y *= nextHeight / height;
      drop.targetX *= nextWidth / width;
      drop.targetY *= nextHeight / height;
    }
    width = nextWidth;
    height = nextHeight;
    for (const canvas of [trails, spray]) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    marks.setTransform(ratio, 0, 0, ratio, 0, 0);
    fluid.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (hasMarks) {
      marks.drawImage(preserved, 0, 0, width, height);
    }
    draw();
  }

  function circle(context, x, y, radius, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, radius, 0, 2 * Math.PI);
    context.fill();
  }

  function stamp(x, y) {
    const radius = 1.5 + Math.random() * 4.5;
    circle(marks, x, y, radius, '#ffd34681');
    circle(marks, x - radius * .2, y - radius * .25, radius * .55, '#fff3a655');
    if (Math.random() < .18) {
      circle(marks, x + (Math.random() - .5) * 12, y + Math.random() * 9, 1.4, '#ffc32496');
    }
  }

  function draw() {
    fluid.clearRect(0, 0, width, height);
    if (!width) return;
    for (const drop of particles) {
      fluid.globalAlpha = Math.min(1, (drop.life - drop.age) * 12);
      fluid.strokeStyle = drop.color;
      fluid.lineWidth = drop.radius * 1.6;
      fluid.lineCap = 'round';
      fluid.beginPath();
      fluid.moveTo(drop.x - drop.vx * .009, drop.y - drop.vy * .009);
      fluid.lineTo(drop.x, drop.y);
      fluid.stroke();
    }
    fluid.globalAlpha = 1;
    const x = aim.x * width;
    const y = aim.y * height;
    fluid.strokeStyle = '#fff2a8';
    fluid.lineWidth = 1;
    fluid.beginPath();
    fluid.arc(x, y, 5, 0, 2 * Math.PI);
    fluid.stroke();
  }

  function emit() {
    const x = aim.x * width;
    const y = aim.y * height;
    if (motion.matches) {
      stamp(x, y);
      return;
    }
    const drop = pool.pop();
    if (!drop) return;
    const gravity = 620;
    const life = .12 + Math.random() * .16;
    const targetX = x + (Math.random() - .5) * 14;
    const targetY = y + (Math.random() - .5) * 14;
    const sourceX = width * .5;
    const sourceY = height - 5;
    Object.assign(drop, {
      x: sourceX, y: sourceY, targetX, targetY, life, age: 0, gravity,
      vx: (targetX - sourceX) / life,
      vy: (targetY - sourceY) / life - gravity * life / 2,
      radius: 1 + Math.random() * 2.4,
      color: colors[Math.floor(Math.random() * colors.length)],
    });
    particles.push(drop);
  }

  function tick(time) {
    frame = 0;
    const elapsed = previousTime ? Math.min((time - previousTime) / 1000, .035) : 1 / 60;
    previousTime = time;
    if (pointerId !== null || keyboard) {
      scheduledEmission += elapsed * (motion.matches ? 24 : 160);
      while (scheduledEmission >= 1) {
        emit();
        scheduledEmission -= 1;
      }
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const drop = particles[i];
      drop.age += elapsed;
      if (drop.age >= drop.life) {
        stamp(drop.targetX, drop.targetY);
        pool.push(drop);
        particles[i] = particles[particles.length - 1];
        particles.pop();
      } else {
        drop.x += drop.vx * elapsed;
        drop.y += drop.vy * elapsed + drop.gravity * elapsed * elapsed / 2;
        drop.vy += drop.gravity * elapsed;
      }
    }
    draw();
    if (pointerId !== null || keyboard || particles.length) schedule();
    else previousTime = 0;
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(tick);
  }

  function aimAt(event) {
    const rect = stage.getBoundingClientRect();
    aim = {
      x: clamp((event.clientX - rect.left) / rect.width, .01, .99),
      y: clamp((event.clientY - rect.top) / rect.height, .01, .99),
    };
    if (!frame) draw();
  }

  stage.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointerId !== null) return;
    stage.focus({ preventScroll: true });
    stage.setPointerCapture(event.pointerId);
    pointerId = event.pointerId;
    aimAt(event);
    scheduledEmission = 1;
    schedule();
  }, options);

  stage.addEventListener('pointermove', event => {
    if (pointerId === event.pointerId || (pointerId === null && event.pointerType === 'mouse')) aimAt(event);
  }, options);

  function release(event) {
    if (pointerId === event.pointerId) pointerId = null;
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    stage.addEventListener(type, release, options);
  }

  const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  stage.addEventListener('keydown', event => {
    if (event.code === 'Space') {
      event.preventDefault();
      keyboard = true;
      if (!event.repeat) scheduledEmission = 1;
      schedule();
    } else if (directions[event.key]) {
      event.preventDefault();
      const [x, y] = directions[event.key];
      aim.x = clamp(aim.x + x * .035, .01, .99);
      aim.y = clamp(aim.y + y * .035, .01, .99);
      if (!frame) draw();
    }
  }, options);

  stage.addEventListener('keyup', event => {
    if (event.code === 'Space') keyboard = false;
  }, options);
  stage.addEventListener('blur', () => { keyboard = false; }, options);

  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  resize();

  function clear() {
    cancelAnimationFrame(frame);
    frame = previousTime = scheduledEmission = 0;
    if (pointerId !== null && stage.hasPointerCapture(pointerId)) stage.releasePointerCapture(pointerId);
    pointerId = null;
    keyboard = false;
    pool.push(...particles.splice(0));
    marks.clearRect(0, 0, width, height);
    draw();
  }

  return {
    clear,
    dispose() {
      observer.disconnect();
      events.abort();
      clear();
      trails.width = spray.width = 0;
    },
  };
}
