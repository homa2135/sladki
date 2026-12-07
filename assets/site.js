import { createPaint } from './paint.js';

const motion = matchMedia('(prefers-reduced-motion: reduce)');
const pointer = matchMedia('(pointer: fine)');
const smallScreen = matchMedia('(max-width: 940px)');
const header = document.querySelector('.header');
const menu = document.querySelector('.menu');
const navigation = document.querySelector('#navigation');
const navLinks = [...document.querySelectorAll('#navigation a, .chapter-nav a')];
const sections = [...navigation.querySelectorAll('a')].map(link => document.querySelector(link.hash));
const hero = sections[0];
const heroVideo = document.querySelector('#hero-video');
const motionControl = document.querySelector('.motion-control');
let heroVisible = false;
let backgroundPaused = false;
let playbackRequested = false;

const root = document.documentElement;
const connection = navigator.connection;
const limitedDevice = () => connection?.saveData ||
  (navigator.deviceMemory && navigator.deviceMemory <= 2) ||
  (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2);

function updateEffects() {
  root.dataset.effects = motion.matches || limitedDevice() ? 'low' : pointer.matches && !smallScreen.matches ? 'high' : 'medium';
  root.toggleAttribute('data-paused', document.hidden);
  queueScroll();
  updateBackground();
}

function showImage(image) {
  image.hidden = !image.naturalWidth;
}

function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  navigation.classList.toggle('open', open);
}

menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') === 'false'));
navigation.addEventListener('click', event => {
  if (event.target.closest('a')) setMenu(false);
});
document.addEventListener('click', event => {
  if (!header.contains(event.target)) setMenu(false);
});
header.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navigation.classList.contains('open')) {
    setMenu(false);
    menu.focus();
  }
});

let scrollFrame = 0;
function updateScroll() {
  scrollFrame = 0;
  const heroBounds = hero.getBoundingClientRect();
  header.classList.toggle('compact', heroBounds.bottom <= Math.min(280, innerHeight * .42));
  let current = sections[0];
  const marker = Math.max(100, innerHeight * .24);
  for (const section of sections) {
    if (section.getBoundingClientRect().top <= marker) current = section;
  }
  if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) current = sections.at(-1);
  navLinks.forEach(link => {
    if (link.hash === '#' + current.id) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
  const offset = root.dataset.effects === 'high' && !backgroundPaused ? Math.min(scrollY * .04, 12) : 0;
  hero.style.setProperty('--pan-y', offset + 'px');
}
function queueScroll() {
  if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScroll);
}
addEventListener('scroll', queueScroll, { passive: true });
addEventListener('resize', queueScroll);
motion.addEventListener('change', updateEffects);
pointer.addEventListener('change', updateEffects);
smallScreen.addEventListener('change', updateEffects);
connection?.addEventListener('change', updateEffects);
document.addEventListener('visibilitychange', updateEffects);
updateEffects();
updateScroll();

function updateBackground() {
  const effectsAllowed = root.dataset.effects !== 'low';
  motionControl.hidden = !effectsAllowed;
  hero.classList.toggle('background-paused', backgroundPaused);
  motionControl.textContent = backgroundPaused ? 'Запустить фон' : 'Остановить фон';

  const shouldPlay = effectsAllowed && heroVisible && !document.hidden && !backgroundPaused;
  if (playbackRequested === shouldPlay) return;
  playbackRequested = shouldPlay;
  if (!shouldPlay) {
    heroVideo.pause();
    return;
  }

  if (!heroVideo.hasAttribute('src')) {
    heroVideo.src = root.dataset.effects === 'medium' ? heroVideo.dataset.mobileSrc : heroVideo.dataset.src;
  }
  heroVideo.hidden = false;
  heroVideo.play().catch(() => {
    if (heroVideo.error) heroVideo.hidden = true;
  });
}

heroVideo.addEventListener('playing', () => heroVideo.classList.add('is-playing'));
heroVideo.addEventListener('error', () => {
  heroVideo.hidden = true;
  heroVideo.classList.remove('is-playing');
});
motionControl.addEventListener('click', () => {
  backgroundPaused = !backgroundPaused;
  updateBackground();
});

const visibility = new IntersectionObserver(([entry]) => {
  heroVisible = entry.isIntersecting;
  hero.classList.toggle('in-view', heroVisible);
  updateBackground();
});
visibility.observe(hero);

const reveals = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.add('visible');
    reveals.unobserve(entry.target);
  }
}, { threshold: .12 });
document.querySelectorAll('.reveal').forEach(element => {
  if (element.getBoundingClientRect().top >= innerHeight) {
    element.classList.add('will-reveal');
    reveals.observe(element);
  }
});

let lightFrame = 0;
hero.addEventListener('pointermove', event => {
  if (root.dataset.effects !== 'high' || event.pointerType === 'touch' || backgroundPaused) return;
  cancelAnimationFrame(lightFrame);
  lightFrame = requestAnimationFrame(() => {
    const rect = hero.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    hero.style.setProperty('--light-x', 58 + x * 30 + '%');
    hero.style.setProperty('--light-y', 25 + y * 40 + '%');
    hero.style.setProperty('--pan-x', (x - .5) * 10 + 'px');
  });
});
hero.addEventListener('pointerleave', () => {
  cancelAnimationFrame(lightFrame);
  for (const property of ['--light-x', '--light-y', '--pan-x']) hero.style.removeProperty(property);
});

const count = document.querySelector('#review-count');
const counterObserver = new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) return;
  counterObserver.disconnect();
  if (motion.matches) return;
  const started = performance.now();
  function countUp(now) {
    if (motion.matches || document.hidden) {
      count.textContent = '300';
      return;
    }
    const progress = Math.min((now - started) / 860, 1);
    count.textContent = Math.round(300 * (1 - (1 - progress) ** 3));
    if (progress < 1) requestAnimationFrame(countUp);
  }
  requestAnimationFrame(countUp);
}, { threshold: .35 });
counterObserver.observe(count.closest('.review-number'));

async function copyHandle(handle) {
  try {
    await navigator.clipboard.writeText(handle);
    return true;
  } catch {
    const input = document.createElement('textarea');
    const focused = document.activeElement;
    input.value = handle;
    input.readOnly = true;
    input.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
    document.body.append(input);
    input.select();
    try {
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      input.remove();
      focused?.focus({ preventScroll: true });
    }
  }
}

const status = document.querySelector('#copy-status');
let noticeTimer;
function showNotice(message) {
  clearTimeout(noticeTimer);
  status.textContent = message;
  status.classList.add('visible');
  noticeTimer = setTimeout(() => status.classList.remove('visible'), 1900);
}
document.querySelectorAll('[data-copy]').forEach(button => {
  let reset;
  const feedback = button.querySelector('.copy-feedback');
  const original = feedback?.textContent ?? button.innerHTML;
  function showFeedback(message) {
    if (feedback) feedback.textContent = message;
    else button.textContent = message;
  }
  button.addEventListener('click', async () => {
    const handle = button.dataset.copy;
    clearTimeout(reset);
    if (await copyHandle(handle)) {
      showFeedback('Скопировано');
      showNotice(handle + ' скопирован');
    } else {
      showFeedback('Не удалось скопировать');
      showNotice('Не удалось скопировать ' + handle);
    }
    reset = setTimeout(() => {
      if (feedback) feedback.textContent = original;
      else button.innerHTML = original;
    }, 1800);
  });
});

const dialog = document.querySelector('#beyend');
const hint = document.querySelector('#hint');
const close = document.querySelector('#close-beyend');
const image = document.querySelector('#beyend-art');
const stage = dialog.querySelector('.paint-stage');
let paint;
let previousOverflow;
let backdropPress = false;
let closeTimer;

image.addEventListener('load', () => {
  showImage(image);
  stage.querySelector('.paint-placeholder').hidden = !image.hidden;
});

hint.addEventListener('click', () => {
  if (dialog.open) return;
  previousOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  if (!image.hasAttribute('src')) image.src = 'assets/beyend.webp';
  dialog.showModal();
  paint = createPaint(stage);
});

function closeDialog() {
  if (!dialog.open || dialog.classList.contains('closing')) return;
  if (motion.matches) {
    dialog.close();
    return;
  }
  dialog.classList.add('closing');
  closeTimer = setTimeout(() => dialog.close(), 185);
}

dialog.addEventListener('cancel', event => {
  event.preventDefault();
  closeDialog();
});
dialog.addEventListener('pointerdown', event => { backdropPress = event.target === dialog; });
dialog.addEventListener('click', event => {
  if (backdropPress && event.target === dialog) closeDialog();
  backdropPress = false;
});
dialog.addEventListener('close', () => {
  clearTimeout(closeTimer);
  dialog.classList.remove('closing');
  paint?.dispose();
  paint = undefined;
  document.body.style.overflow = previousOverflow;
  hint.focus({ preventScroll: true });
});
const clear = document.querySelector('#clear-paint');

function acceptTouchTap(button, action) {
  let touchId = null;
  button.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch') touchId = event.pointerId;
  });
  button.addEventListener('pointercancel', () => { touchId = null; });
  button.addEventListener('pointerup', event => {
    if (touchId !== event.pointerId) return;
    touchId = null;
    if (button.contains(document.elementFromPoint(event.clientX, event.clientY))) action();
  });
  button.addEventListener('click', action);
}

acceptTouchTap(close, closeDialog);
acceptTouchTap(clear, () => paint?.clear());
