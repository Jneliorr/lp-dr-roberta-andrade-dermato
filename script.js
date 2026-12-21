function setupMenu() {
  const toggle = document.querySelector('.menu-toggle');
  const menu = document.querySelector('#menu');
  const compact = matchMedia('(max-width: 1020px)');
  const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';

  function showMenu(open) {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
  }

  toggle.addEventListener('click', () => showMenu(!isOpen()));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && isOpen()) {
      showMenu(false);
      toggle.focus();
    }
  });
  menu.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || !isOpen()) return;
    const section = document.querySelector(link.hash);
    showMenu(false);
    section.tabIndex = -1;
    section.focus({ preventScroll: true });
  });
  compact.addEventListener('change', () => showMenu(false));
  toggle.hidden = false;
  document.documentElement.classList.add('menu-ready');
}

function setupReviews() {
  const section = document.querySelector('.reviews');
  const list = section.querySelector('.reviews-list');
  const cards = [...list.children];
  const count = cards.length;
  if (count < 2) return;

  const arrows = section.querySelector('.reviews-arrows');
  const controls = section.querySelector('.reviews-controls');
  const track = controls.querySelector('.reviews-track span');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const wrap = n => ((n % count) + count) % count;
  const distanceTo = (i, center) => wrap(i - center + count / 2) - count / 2;
  let position = 0, target = 0, velocity = 0, frame = 0, lastTime = 0;
  let selected = -1, drag = null;
  const dots = cards.map((card, index) => {
    const avatar = document.createElement('span');
    avatar.className = 'avatar';
    avatar.ariaHidden = 'true';
    avatar.textContent = card.querySelector('b').textContent.split(' ').slice(0, 2)
      .map(word => word[0]).join('').toUpperCase();
    card.querySelector('p').prepend(avatar);

    const dot = document.createElement('button');
    dot.setAttribute('aria-label', 'Mostrar avaliação ' + (index + 1) + ' de ' + count);
    dot.addEventListener('click', () => go(target + distanceTo(index, target)));
    controls.querySelector('.reviews-dots').append(dot);
    return dot;
  });

  function render() {
    const center = wrap(Math.round(position));
    cards.forEach((card, i) => {
      const distance = distanceTo(i, position);
      const depth = Math.abs(distance);
      const still = reduced.matches;
      const active = center === i;
      card.style.setProperty('--distance', distance);
      card.style.zIndex = Math.round(100 - depth * 10);
      card.style.transform = still ? 'none' :
        `translate3d(${distance * 83}%, 0, ${-depth * 90}px) rotateY(${-distance * 20}deg) scale(${1 - depth * .09})`;
      card.style.opacity = still ? Number(active) : Math.max(0, 1 - depth ** 2.5 * .21);
      card.style.filter = still || depth < .01 ? 'none' : `blur(${depth * 1.4}px)`;
      if (selected !== center) {
        card.setAttribute('aria-hidden', String(!active));
        if (active) dots[i].setAttribute('aria-current', 'true');
        else dots[i].removeAttribute('aria-current');
      }
    });
    if (selected !== center) {
      track.style.width = (center + 1) * 100 / count + '%';
      selected = center;
    }
    section.style.setProperty('--glow', (50 - Math.cos(position * Math.PI * 2 / count) * 30) + '%');
  }

  function animate(time) {
    const dt = Math.min((time - lastTime) / 1000, .032);
    lastTime = time;
    velocity += ((target - position) * 140 - velocity * 17) * dt;
    position += velocity * dt;
    if (Math.abs(target - position) < .001 && Math.abs(velocity) < .01) {
      position = target = wrap(target);
      frame = velocity = 0;
    } else {
      frame = requestAnimationFrame(animate);
    }
    render();
  }

  function go(index) {
    cancelAnimationFrame(frame);
    target = Math.round(index);
    if (reduced.matches) {
      position = target = wrap(target);
      velocity = 0;
      render();
    } else {
      lastTime = performance.now();
      frame = requestAnimationFrame(animate);
    }
  }

  arrows.firstElementChild.addEventListener('click', () => go(target - 1));
  arrows.lastElementChild.addEventListener('click', () => go(target + 1));
  section.addEventListener('keydown', event => {
    const keys = { ArrowLeft: target - 1, ArrowRight: target + 1, Home: 0, End: count - 1 };
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    const index = keys[event.key];
    go(target + distanceTo(index, target));
    if (dots.includes(event.target)) dots[wrap(index)].focus({ preventScroll: true });
  });
  list.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    cancelAnimationFrame(frame);
    velocity = 0;
    drag = {
      id: event.pointerId, x: event.clientX, start: event.clientX,
      card: cards.indexOf(event.target.closest('li')),
      time: event.timeStamp, width: cards[0].offsetWidth * .83
    };
    list.setPointerCapture(event.pointerId);
  });
  list.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const delta = (drag.x - event.clientX) / drag.width;
    const seconds = Math.max(event.timeStamp - drag.time, 12) / 1000;
    velocity = Math.max(-5, Math.min(5, delta / seconds));
    position += delta;
    drag.x = event.clientX;
    drag.time = event.timeStamp;
    render();
  });
  list.addEventListener('lostpointercapture', event => {
    if (event.pointerId !== drag?.id) return;
    if (event.timeStamp - drag.time > 100) velocity = 0;
    const tap = Math.abs(event.clientX - drag.start) < 5 && drag.card !== -1;
    const next = tap ? position + distanceTo(drag.card, position) : position + velocity * .11;
    drag = null;
    go(next);
  });
  reduced.addEventListener('change', () => { render(); go(target); });
  list.tabIndex = 0;
  section.classList.add('enhanced');
  controls.hidden = arrows.hidden = false;
  render();
}

setupMenu();
setupReviews();

if ('IntersectionObserver' in window) {
  const visible = new Set()
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target)
      else visible.delete(entry.target)
    }
    document.body.classList.toggle('booking-visible', visible.size > 0)
  })
  document.querySelectorAll('.hero, .contact, .site-footer').forEach(section => observer.observe(section))
}
