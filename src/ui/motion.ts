// Manages reduced motion and ambient animation flags for the hero and terminal cursor.
const cursorIdleAfter = 10_000;
export const interactionDuration = 440;
const interactions = new Set<Animation>();

export function canAnimateInteraction() {
  return document.documentElement.dataset.motion !== 'off' && !document.hidden;
}

export function animateInteraction(
  node: HTMLElement,
  frames: Keyframe[],
  options: KeyframeAnimationOptions = {},
) {
  const animation = node.animate(frames, {
    duration: interactionDuration,
    easing: 'cubic-bezier(.4, 0, .2, 1)',
    ...options,
  });
  interactions.add(animation);
  const clear = () => interactions.delete(animation);
  animation.addEventListener('cancel', clear, { once: true });
  animation.addEventListener('finish', clear, { once: true });
  return animation;
}

export function createDisclosure(root: HTMLElement, body: HTMLElement, initiallyOpen: boolean) {
  root.classList.add('disclosure');
  body.classList.add('disclosure__body');
  root.append(body);
  root.hidden = !initiallyOpen;
  root.inert = !initiallyOpen;
  let open = initiallyOpen;
  let animation: Animation | undefined;

  function settle() {
    root.hidden = !open;
    root.removeAttribute('data-sliding');
    if (animation) {
      animation.onfinish = null;
      animation.cancel();
      animation = undefined;
    }
  }

  return (next: boolean) => {
    if (open === next) return;
    open = next;
    root.inert = !open;
    if (!canAnimateInteraction()) {
      settle();
      return;
    }
    if (animation) {
      animation.reverse();
      return;
    }
    root.hidden = false;
    root.setAttribute('data-sliding', '');
    const closed = { gridTemplateRows: '0fr', opacity: 0 };
    const expanded = { gridTemplateRows: '1fr', opacity: 1 };
    animation = animateInteraction(root, [closed, expanded], { fill: 'both' });
    if (!open) {
      animation.currentTime = interactionDuration;
      animation.reverse();
    }
    animation.onfinish = () => {
      if (animation?.playState === 'finished') settle();
    };
  };
}

// Keep transitions local. Avoid taking another full-page snapshot while tabs are changing.
export function reveal(node: HTMLElement) {
  if (document.documentElement.dataset.motion === 'off' || document.hidden) return;
  node.animate(
    [
      { opacity: 0.42, translate: '0 .32rem' },
      { opacity: 1, translate: '0 0' },
    ],
    { duration: 210, easing: 'cubic-bezier(.2,.8,.25,1)' },
  );
}

export function connectMotion(hero: HTMLElement) {
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let inView = true;
  let lastActivity = performance.now();

  function update() {
    root.dataset.motion = reduced.matches ? 'off' : 'normal';
    root.toggleAttribute('data-motion-paused', document.hidden || !inView);
    root.toggleAttribute('data-document-hidden', document.hidden);
    if (!canAnimateInteraction()) {
      for (const animation of interactions) {
        if (animation.playState !== 'idle') animation.finish();
      }
    }
  }

  function checkIdle() {
    const remaining = cursorIdleAfter - (performance.now() - lastActivity);
    if (remaining > 0) window.setTimeout(checkIdle, remaining);
    else root.setAttribute('data-cursor-idle', '');
  }

  function recordActivity() {
    lastActivity = performance.now();
    if (root.hasAttribute('data-cursor-idle')) {
      root.removeAttribute('data-cursor-idle');
      window.setTimeout(checkIdle, cursorIdleAfter);
    }
  }

  reduced.addEventListener('change', update);
  document.addEventListener('visibilitychange', update);
  for (const event of ['pointerdown', 'pointermove', 'keydown', 'scroll']) {
    window.addEventListener(event, recordActivity, { passive: true });
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      update();
    }).observe(hero);
  }

  window.setTimeout(checkIdle, cursorIdleAfter);
  update();
  return () => root.dataset.motion !== 'off' && !root.hasAttribute('data-motion-paused');
}
