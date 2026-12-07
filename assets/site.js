import { createPaint } from './paint.js';

const motion = matchMedia('(prefers-reduced-motion: reduce)');
const pointer = matchMedia('(pointer: fine)');
const header = document.querySelector('.header');
const menu = document.querySelector('.menu');
const navigation = document.querySelector('#navigation');
const navLinks = [...navigation.querySelectorAll('a')];
const sections = navLinks.map(link => document.querySelector(link.hash));
const hero = sections[0];
const heroArt = document.querySelector('.hero-art');

function showImage(image) {
  image.hidden = !image.naturalWidth;
}

heroArt.addEventListener('load', () => showImage(heroArt));
if (heroArt.complete) showImage(heroArt);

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
  header.classList.toggle('compact', scrollY > 24);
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
  const offset = motion.matches || pointer.matches === false ? 0 : Math.min(scrollY * .12, 72);
  hero.style.setProperty('--parallax', offset + 'px');
}
function queueScroll() {
  if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScroll);
}
addEventListener('scroll', queueScroll, { passive: true });
addEventListener('resize', queueScroll);
motion.addEventListener('change', queueScroll);
updateScroll();

const visibility = new IntersectionObserver(([entry]) => {
  hero.classList.toggle('in-view', entry.isIntersecting);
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

function trackLight(element, variable) {
  element.addEventListener('pointermove', event => {
    if (!pointer.matches || motion.matches || event.pointerType === 'touch') return;
    const rect = element.getBoundingClientRect();
    element.style.setProperty(variable + '-x', 100 * (event.clientX - rect.left) / rect.width + '%');
    element.style.setProperty(variable + '-y', 100 * (event.clientY - rect.top) / rect.height + '%');
  });
  element.addEventListener('pointerleave', () => {
    element.style.removeProperty(variable + '-x');
    element.style.removeProperty(variable + '-y');
  });
}

trackLight(hero, '--light');
document.querySelectorAll('.contact').forEach(card => trackLight(card, '--card'));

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
document.querySelectorAll('[data-copy]').forEach(button => {
  let reset;
  const original = button.innerHTML;
  button.addEventListener('click', async () => {
    const handle = button.dataset.copy;
    clearTimeout(reset);
    if (await copyHandle(handle)) {
      button.textContent = 'Скопировано';
      status.textContent = handle + ' скопирован';
    } else {
      button.textContent = 'Не удалось скопировать';
      status.textContent = 'Автокопирование недоступно. Имя пользователя ' + handle;
    }
    reset = setTimeout(() => { button.innerHTML = original; }, 1800);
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
