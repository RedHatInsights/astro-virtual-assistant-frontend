import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';

export interface FullscreenHostProps {
  isFullscreen: boolean;
  children: React.ReactNode;
}

// Unique to the fullscreen toggle — PF's pf-chatbot__button--toggle-menu is shared by every header button.
const TOGGLE_SELECTOR = '.universal-chatbot__button--toggle-fullscreen';

interface ScrollEntry {
  el: HTMLElement;
  top: number;
  left: number;
  atBottom: boolean;
}

const captureScroll = (root: HTMLElement): ScrollEntry[] =>
  Array.from(root.querySelectorAll<HTMLElement>('*'))
    .filter((el) => el.scrollTop !== 0 || el.scrollLeft !== 0)
    .map((el) => ({
      el,
      top: el.scrollTop,
      left: el.scrollLeft,
      atBottom: el.scrollHeight - el.clientHeight - el.scrollTop < 2,
    }));

// Pixel offsets don't survive the width change, so keep anything pinned to the bottom (the conversation) pinned.
const restoreScroll = (entries: ScrollEntry[]) => {
  entries.forEach(({ el, top, left, atBottom }) => {
    el.scrollTop = atBottom ? el.scrollHeight : top;
    el.scrollLeft = left;
  });
};

/**
 * Renders its children once into a host element and moves that element between the embedding slot (the
 * Help panel) and document.body, so fullscreen never remounts the chat. A remount would lose the composer
 * draft, and fullscreen can't stay in the Help panel because its transformed drawer traps `position: fixed`.
 */
const FullscreenHost: React.FC<FullscreenHostProps> = ({ isFullscreen, children }) => {
  const slotRef = useRef<HTMLDivElement>(null);
  const host = useMemo(() => {
    const el = document.createElement('div');
    // Keeps the app's prefixed SASS applying wherever the host is mounted.
    el.className = 'virtualAssistant';
    return el;
  }, []);

  useLayoutEffect(() => {
    const target = isFullscreen ? document.body : slotRef.current;
    if (!target || host.parentElement === target) {
      return;
    }

    const isInitialMount = host.parentElement === null;
    const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focused = active && host.contains(active) ? active : null;
    // PF can replace the toggle on a mode switch, which drops focus to <body>.
    const focusLost = !active || active === document.body;
    const scroll = captureScroll(host);

    host.classList.toggle('pf-v6-u-h-100', !isFullscreen);

    target.appendChild(host);
    restoreScroll(scroll);

    // Re-parenting blurs the focused element: restore it, or land on the toggle if focus was lost.
    if (focused) {
      focused.focus({ preventScroll: true });
    } else if (focusLost && !isInitialMount) {
      host.querySelector<HTMLElement>(TOGGLE_SELECTOR)?.focus({ preventScroll: true });
    }
  }, [isFullscreen, host]);

  useEffect(() => () => host.remove(), [host]);

  return (
    <div ref={slotRef} className="pf-v6-u-h-100">
      {createPortal(children, host)}
    </div>
  );
};

export default FullscreenHost;
