import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import FullscreenHost from '../FullscreenHost';

// Mirrors the header DOM: the history menu button comes first and shares the PF class with the toggle.
const headerButtons = (
  <>
    <div className="pf-chatbot__menu">
      <button type="button" className="pf-chatbot__button--toggle-menu" aria-label="Chat history menu" />
    </div>
    <button
      type="button"
      className="pf-chatbot__button--toggle-menu universal-chatbot__button--toggle-fullscreen"
      aria-label="Switch chatbot to fullscreen mode"
    />
  </>
);

const Harness = ({ isFullscreen }: { isFullscreen: boolean }) => <FullscreenHost isFullscreen={isFullscreen}>{headerButtons}</FullscreenHost>;

describe('FullscreenHost focus compensation', () => {
  it('restores lost focus to the fullscreen toggle, not the first menu-styled button', () => {
    // Focusing the history menu button instead would flash its tooltip mid-transition.
    const { rerender } = render(<Harness isFullscreen />);
    rerender(<Harness isFullscreen={false} />);

    expect(screen.getByRole('button', { name: 'Switch chatbot to fullscreen mode' })).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Chat history menu' })).not.toHaveFocus();
  });

  it('restores focus to the previously focused element after re-parenting', () => {
    const { rerender } = render(<Harness isFullscreen />);
    const history = screen.getByRole('button', { name: 'Chat history menu' });
    history.focus();
    rerender(<Harness isFullscreen={false} />);

    expect(history).toHaveFocus();
  });
});
