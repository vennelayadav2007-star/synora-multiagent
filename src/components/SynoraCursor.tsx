import { useEffect, useRef, useState } from 'react';

const INTERACTIVE_SELECTOR = [
  'a[href]',
  'button:not(:disabled)',
  'select:not(:disabled)',
  'label[for]',
  '[role="button"]',
  '[role="option"]',
  '[role="combobox"]',
  '[role="tab"]',
  'input[type="checkbox"]:not(:disabled)',
  'input[type="radio"]:not(:disabled)',
  'input[type="file"]:not(:disabled)',
  'input[type="range"]:not(:disabled)',
  '.synora-card-hover',
  '.synora-glow-opt',
].join(',');

const TEXT_INPUT_SELECTOR = [
  'input[type="text"]',
  'input[type="search"]',
  'input[type="number"]',
  'input[type="email"]',
  'input[type="url"]',
  'input[type="password"]',
  'input[type="tel"]',
  'textarea',
  '[contenteditable="true"]',
  '[contenteditable=""]',
].join(',');

const GLOW_TARGET_SELECTOR = [
  '.synora-glow-opt',
  '.synora-card-hover',
  'nav button',
  '[role="option"]',
  '.synora-stat-card',
].join(',');

export function SynoraCursor() {
  const [enabled, setEnabled] = useState(false);

  const coreRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const auraRef = useRef<HTMLDivElement>(null);
  const rippleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;

    const finePointer = window.matchMedia('(pointer: fine)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const updateEnabled = () => {
      setEnabled(finePointer.matches && !reducedMotion.matches);
    };

    updateEnabled();
    finePointer.addEventListener('change', updateEnabled);
    reducedMotion.addEventListener('change', updateEnabled);

    return () => {
      finePointer.removeEventListener('change', updateEnabled);
      reducedMotion.removeEventListener('change', updateEnabled);
    };
  }, []);

  useEffect(() => {
    if (!enabled) {
      document.documentElement.classList.remove('synora-custom-cursor');
      return;
    }

    document.documentElement.classList.add('synora-custom-cursor');

    let mouseX = -120;
    let mouseY = -120;
    let ringX = -120;
    let ringY = -120;
    let auraX = -120;
    let auraY = -120;
    let visible = false;
    let mode: 'default' | 'interactive' | 'text' = 'default';
    let pressed = false;
    let activeGlowEl: HTMLElement | null = null;
    let rafId = 0;

    const applyVisualState = () => {
      const core = coreRef.current;
      const ring = ringRef.current;
      const aura = auraRef.current;

      if (!core || !ring || !aura) return;

      const isHidden = !visible || mode === 'text';
      core.style.opacity = isHidden ? '0' : '1';
      ring.style.opacity = isHidden ? '0' : mode === 'interactive' ? '1' : '0.88';
      aura.style.opacity = isHidden ? '0' : mode === 'interactive' ? '0.95' : '0.52';

      core.dataset.mode = mode;
      core.dataset.pressed = pressed ? 'true' : 'false';
      ring.dataset.mode = mode;
      ring.dataset.pressed = pressed ? 'true' : 'false';
      aura.dataset.mode = mode;
    };

    const clearGlowEl = () => {
      if (activeGlowEl) {
        activeGlowEl.removeAttribute('data-synora-lit');
        activeGlowEl = null;
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;

      mouseX = e.clientX;
      mouseY = e.clientY;
      if (!visible) {
        ringX = mouseX;
        ringY = mouseY;
        auraX = mouseX;
        auraY = mouseY;
        visible = true;
      }

      const target = e.target as HTMLElement | null;
      if (target) {
        const isText = Boolean(target.closest(TEXT_INPUT_SELECTOR));
        const isInteractive = !isText && Boolean(target.closest(INTERACTIVE_SELECTOR));
        mode = isText ? 'text' : isInteractive ? 'interactive' : 'default';

        const glowTarget = target.closest(GLOW_TARGET_SELECTOR) as HTMLElement | null;
        if (glowTarget && !glowTarget.hasAttribute('disabled')) {
          if (activeGlowEl && activeGlowEl !== glowTarget) {
            activeGlowEl.removeAttribute('data-synora-lit');
          }
          const rect = glowTarget.getBoundingClientRect();
          const relX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
          const relY = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
          glowTarget.style.setProperty('--synora-mx', `${relX}px`);
          glowTarget.style.setProperty('--synora-my', `${relY}px`);
          glowTarget.setAttribute('data-synora-lit', 'true');
          activeGlowEl = glowTarget;
        } else {
          clearGlowEl();
        }
      }

      applyVisualState();
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      pressed = true;
      applyVisualState();

      const ripple = rippleRef.current;
      if (ripple && mode !== 'text') {
        ripple.style.left = `${e.clientX}px`;
        ripple.style.top = `${e.clientY}px`;
        ripple.classList.remove('synora-ripple-active');
        // Force reflow so rapid clicks restart the soft ripple cleanly
        void ripple.offsetWidth;
        ripple.classList.add('synora-ripple-active');
      }
    };

    const handlePointerUp = () => {
      pressed = false;
      applyVisualState();
    };

    const handlePointerLeave = () => {
      visible = false;
      clearGlowEl();
      applyVisualState();
    };

    const handleBlur = () => {
      visible = false;
      pressed = false;
      clearGlowEl();
      applyVisualState();
    };

    const tick = () => {
      ringX += (mouseX - ringX) * 0.22;
      ringY += (mouseY - ringY) * 0.22;
      auraX += (mouseX - auraX) * 0.12;
      auraY += (mouseY - auraY) * 0.12;

      if (coreRef.current) {
        coreRef.current.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) translate(-50%, -50%)`;
      }
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%)`;
      }
      if (auraRef.current) {
        auraRef.current.style.transform = `translate3d(${auraX}px, ${auraY}px, 0) translate(-50%, -50%)`;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('pointerup', handlePointerUp, { passive: true });
    document.addEventListener('mouseleave', handlePointerLeave);
    window.addEventListener('blur', handleBlur);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      document.removeEventListener('mouseleave', handlePointerLeave);
      window.removeEventListener('blur', handleBlur);
      clearGlowEl();
      document.documentElement.classList.remove('synora-custom-cursor');
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <>
      {/* Ambient soft pastel spotlight halo following the cursor */}
      <div
        ref={auraRef}
        aria-hidden="true"
        className="synora-cursor-aura"
        style={{ opacity: 0 }}
      />

      {/* Delicate scientific orbital ring with twin satellite dots */}
      <div
        ref={ringRef}
        aria-hidden="true"
        className="synora-cursor-ring"
        style={{ opacity: 0 }}
      >
        <div className="synora-cursor-ring-inner">
          <span className="synora-cursor-sat synora-cursor-sat-a" />
          <span className="synora-cursor-sat synora-cursor-sat-b" />
        </div>
      </div>

      {/* Crisp gradient sparkle core dot */}
      <div
        ref={coreRef}
        aria-hidden="true"
        className="synora-cursor-core"
        style={{ opacity: 0 }}
      >
        <div className="synora-cursor-core-inner">
          <svg
            viewBox="0 0 24 24"
            className="w-full h-full"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient id="synoraCursorGrad" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#4F78D3" />
                <stop offset="52%" stopColor="#8774DE" />
                <stop offset="100%" stopColor="#48AFA0" />
              </linearGradient>
            </defs>
            <path
              d="M12 1.5C12.7 7.6 16.4 11.3 22.5 12C16.4 12.7 12.7 16.4 12 22.5C11.3 16.4 7.6 12.7 1.5 12C7.6 11.3 11.3 7.6 12 1.5Z"
              fill="url(#synoraCursorGrad)"
              stroke="#FFFFFF"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>

      {/* Expanding pastel pulse on click */}
      <div ref={rippleRef} aria-hidden="true" className="synora-cursor-ripple" />
    </>
  );
}
