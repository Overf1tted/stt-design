(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function setup(section) {
    const deck = section.querySelector('.deck');
    const cards = [...deck.querySelectorAll('.unit')];
    const dots = [...section.querySelectorAll('[data-goto]')];
    const live = section.querySelector('.count');
    const n = cards.length;
    const mod = x => ((x % n) + n) % n;
    // Signed distance via the shortest path around the ring, in cards.
    const distance = x => mod(x + n / 2) - n / 2;
    let position = 0, target = 0, radius, frame = 0, pointer = null;
    let step, suppress = false;

    function paint(value) {
      position = value;
      cards.forEach((card, i) => {
        const d = distance(i - position);
        const depth = Math.abs(d);
        const opacity = Math.min(1, Math.max(0, (Math.max(radius, 1) + .5 - depth) * 2));
        const style = card.style;
        if (!opacity) {
          if (style.visibility !== 'hidden') style.visibility = 'hidden';
          return;
        }
        // Front card lies flat. Each successive pair recedes and slightly overlaps.
        const near = Math.min(1, depth);
        // Separate the two passing edges before their stacking order flips.
        const clearance = near * (1 - near) * (radius ? 3 : 24);
        const offset = near * (radius ? 93 : 82) + clearance + (depth - near) * 83;
        const angle = Math.sign(d) * (near * 8 + (depth - near) * 4);
        style.visibility = 'visible';
        style.zIndex = 4 - Math.round(depth);
        style.transform = 'translate3d(' + Math.sign(d) * offset + '%,0,0) perspective(900px) rotateY(' + -angle + 'deg) scale(' + (1 - depth * .095) + ')';
        style.opacity = opacity;
      });
    }

    function select(index) {
      const active = mod(index);
      const focus = document.activeElement;
      const moveFocus = deck.contains(focus) && focus.closest('.unit');
      cards.forEach((card, i) => {
        const hidden = Math.abs(distance(i - active)) > radius;
        card.dataset.order = mod(i - active);
        card.querySelector('a').inert = hidden;
        card.querySelector('[data-zoom]').inert = hidden;
        card.setAttribute('aria-hidden', String(hidden));
        dots[i].setAttribute('aria-pressed', String(i === active));
      });
      if (moveFocus) cards[active].querySelector('a').focus({preventScroll:true});
      live.textContent = (active + 1) + ' из ' + n + '. ' + cards[active].querySelector('h3').textContent;
    }

    function go(index, instant = false) {
      cancelAnimationFrame(frame);
      target = index;
      select(target);
      const from = position, delta = target - from;
      if (instant || reduced.matches || Math.abs(delta) < .001) return paint(target);
      const duration = Math.min(450, 185 + 175 * Math.abs(delta));
      const start = performance.now();
      function tick(now) {
        const t = Math.max(0, Math.min(1, (now - start) / duration));
        paint(from + delta * (1 - (1 - t) ** 3));
        if (t < 1) frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    }

    function resize() {
      const next = Number(getComputedStyle(deck).getPropertyValue('--radius'));
      step = cards[0].offsetWidth * (next ? .93 : .82);
      if (next === radius) return;
      radius = next;
      go(target, true);
    }
    resize();
    deck.classList.add('ready');
    new ResizeObserver(resize).observe(deck);
    reduced.addEventListener('change', () => go(target, true));

    deck.querySelectorAll('[data-move]').forEach(button => {
      button.onclick = event => go(target + Number(button.dataset.move), !event.detail);
    });
    dots.forEach((dot, i) => {
      dot.onclick = event => go(target + distance(i - target), !event.detail);
    });
    section.addEventListener('keydown', event => {
      if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      const dir = event.key === 'ArrowRight' ? 1 : -1;
      go(target + dir, true);
      if (dots.includes(event.target)) dots[mod(target)].focus({preventScroll:true});
    });

    deck.addEventListener('dragstart', event => event.preventDefault());
    deck.addEventListener('pointerdown', event => {
      if (!event.isPrimary || pointer || event.button !== 0) return;
      suppress = false;
      if (event.target.closest('button')) return;
      pointer = {id:event.pointerId, x:event.clientX, y:event.clientY, time:event.timeStamp, dragging:false};
    });
    deck.addEventListener('pointermove', event => {
      if (pointer?.id !== event.pointerId) return;
      const dx = pointer.x - event.clientX, dy = pointer.y - event.clientY;
      if (!pointer.dragging) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 7) return;
        if (Math.abs(dy) > Math.abs(dx)) { pointer = null; return; }
        pointer.dragging = true;
        pointer.start = position;
        deck.setPointerCapture(event.pointerId);
        deck.classList.add('dragging');
      }
      cancelAnimationFrame(frame);
      const desired = pointer.start + dx / step;
      if (!reduced.matches) frame = requestAnimationFrame(() => paint(desired));
    });
    function finish(event) {
      if (pointer?.id !== event.pointerId) return;
      const drag = pointer;
      pointer = null;
      if (!drag.dragging) return;
      deck.classList.remove('dragging');
      suppress = true;
      const dx = drag.x - event.clientX;
      const flick = Math.abs(dx) > 14 && Math.abs(dx) / Math.max(1,event.timeStamp - drag.time) > .35;
      const moved = event.type === 'pointerup' && (flick || Math.abs(dx) >= step * .18);
      const travel = moved ? Math.sign(dx) * Math.max(1, Math.round(Math.abs(dx) / step)) : 0;
      go(Math.round(drag.start) + travel);
    }
    deck.addEventListener('pointerup', finish);
    deck.addEventListener('pointercancel', finish);
    // Touch input releases implicit capture on the child when the deck takes over.
    deck.addEventListener('lostpointercapture', event => {
      if (event.target === deck) finish(event);
    });
    deck.addEventListener('pointerleave', event => {
      if (pointer?.id === event.pointerId && !pointer.dragging) pointer = null;
    });

    deck.addEventListener('click', event => {
      if (suppress && event.detail) {
        event.preventDefault();
        event.stopImmediatePropagation();
        suppress = false;
        return;
      }
      const card = event.target.closest('.unit');
      if (!card) return;
      if (card.getAttribute('aria-hidden') === 'true') {
        event.preventDefault();
        event.stopPropagation();
        go(target + distance(cards.indexOf(card) - target));
      } else if (event.target.closest('[data-zoom]')) {
        const photo = document.getElementById('photo');
        photo.querySelector('h2').textContent = card.querySelector('h3').textContent;
        photo.querySelector('img').src = card.querySelector('img').src;
        photo.showModal();
      }
    }, true);

    // One move per horizontal trackpad gesture. Leave wheel scrolling and pinch zoom alone.
    let last = -Infinity, wheel = 0, switched = false;
    deck.addEventListener('wheel', event => {
      if (event.ctrlKey || pointer || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      if (event.cancelable) event.preventDefault();
      if (event.timeStamp - last > 165) { wheel = 0; switched = false; }
      last = event.timeStamp;
      wheel += event.deltaX * (event.deltaMode ? 16 : 1);
      if (!switched && Math.abs(wheel) > 28) {
        switched = true;
        go(target + Math.sign(wheel));
      }
    }, {passive:false});
  }

  document.querySelectorAll('.showcase').forEach(setup);
})();
