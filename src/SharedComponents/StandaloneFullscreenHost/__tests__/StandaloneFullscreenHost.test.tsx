import React from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import StandaloneFullscreenHost from '../StandaloneFullscreenHost';
import VAEmbed from '../../VAEmbed/VAEmbed';
import useStateManager from '../../../aiClients/useStateManager';
import { VirtualAssistantStateSingleton, useIsOpen, useOpenFullscreen, useVirtualAssistant } from '../../../utils/VirtualAssistantStateSingleton';

jest.mock('@patternfly/chatbot', () => ({ ChatbotDisplayMode: { fullscreen: 'fullscreen', embedded: 'embedded' } }));
jest.mock('../../../aiClients/useStateManager', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('@redhat-cloud-services/ai-react-state', () => ({
  AIStateProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
jest.mock('../../../Components/UniversalChatbot/UniversalChatbot', () => ({
  __esModule: true,
  default: ({
    setOpen,
    displayMode,
    showFullscreenToggle,
    currentModel,
    isFullscreen,
    onFullscreenChange,
  }: {
    setOpen: (value: boolean) => void;
    displayMode: string;
    showFullscreenToggle: boolean;
    currentModel: string;
    isFullscreen: boolean;
    onFullscreenChange?: (value: boolean) => void;
  }) => (
    <div
      data-testid="chat"
      data-mode={isFullscreen ? 'fullscreen' : displayMode}
      data-toggle={String(showFullscreenToggle)}
      data-model={currentModel}
    >
      <input aria-label="Draft" />
      {onFullscreenChange && <button onClick={() => onFullscreenChange(!isFullscreen)}>{isFullscreen ? 'Restore' : 'Expand'}</button>}
      <button onClick={() => setOpen(false)}>Close AI assistant</button>
    </div>
  ),
}));

const Launcher = () => {
  const { openFullscreen } = useOpenFullscreen();
  const [isOpen] = useIsOpen();
  return <button onClick={openFullscreen}>Launch (panel {isOpen ? 'open' : 'closed'})</button>;
};

describe('StandaloneFullscreenHost', () => {
  beforeEach(() => {
    VirtualAssistantStateSingleton.setIsOpen(false);
    VirtualAssistantStateSingleton.setFullscreenOrigin(null);
    (useStateManager as jest.Mock).mockReturnValue({
      managers: [{ model: 'selected', stateManager: {} }],
      currentModel: 'selected',
      setCurrentModel: jest.fn(),
    });
  });

  it('opens once, closes without opening the panel, and opens again', () => {
    render(
      <>
        <Launcher />
        <StandaloneFullscreenHost />
      </>
    );
    expect(screen.queryByTestId('chat')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Launch (panel closed)'));
    fireEvent.click(screen.getByText('Launch (panel closed)'));
    expect(screen.getAllByTestId('chat')).toHaveLength(1);
    expect(screen.getByTestId('chat')).toHaveAttribute('data-mode', 'fullscreen');
    expect(screen.getByTestId('chat')).toHaveAttribute('data-model', 'selected');
    expect(screen.getByTestId('chat')).toHaveAttribute('data-toggle', 'false');
    expect(useStateManager).toHaveBeenCalledWith(true);
    fireEvent.click(screen.getByText('Close AI assistant'));
    expect(screen.queryByTestId('chat')).not.toBeInTheDocument();
    expect(VirtualAssistantStateSingleton.getState().fullscreenOrigin).toBeNull();
    expect(screen.getByText('Launch (panel closed)')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Launch (panel closed)'));
    expect(screen.getByTestId('chat')).toBeInTheDocument();
  });

  it('honors requests made before mount and preserves an already open panel', () => {
    VirtualAssistantStateSingleton.setIsOpen(true);
    VirtualAssistantStateSingleton.setFullscreenOrigin('standalone');
    render(
      <>
        <Launcher />
        <StandaloneFullscreenHost />
      </>
    );
    expect(screen.getByTestId('chat')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Close AI assistant'));
    expect(screen.getByText('Launch (panel open)')).toBeInTheDocument();
  });

  it('shares fullscreen ownership and preserves the panel draft on restore and direct launch', () => {
    render(
      <>
        <Launcher />
        <VAEmbed />
        <StandaloneFullscreenHost />
      </>
    );
    const draft = screen.getByLabelText('Draft');
    fireEvent.change(draft, { target: { value: 'unfinished question' } });
    fireEvent.click(screen.getByText('Expand'));
    expect(VirtualAssistantStateSingleton.getState().fullscreenOrigin).toBe('panel');
    expect(screen.getAllByTestId('chat').filter((chat) => chat.dataset.mode === 'fullscreen')).toHaveLength(1);
    fireEvent.click(screen.getByText('Restore'));
    expect(screen.getByLabelText('Draft')).toBe(draft);
    expect(draft).toHaveValue('unfinished question');
    fireEvent.click(screen.getByText('Expand'));
    fireEvent.click(screen.getByText('Launch (panel closed)'));
    expect(VirtualAssistantStateSingleton.getState().fullscreenOrigin).toBe('standalone');
    expect(screen.getAllByTestId('chat').filter((chat) => chat.dataset.mode === 'fullscreen')).toHaveLength(1);
    expect(draft).toHaveValue('unfinished question');
    fireEvent.click(screen.getAllByText('Close AI assistant')[1]);
    expect(screen.getByLabelText('Draft')).toBe(draft);
    expect(VirtualAssistantStateSingleton.getState().isOpen).toBe(false);
  });

  it('closes the panel through its callback and clears its fullscreen ownership on unmount', () => {
    const onClose = jest.fn();
    const { unmount } = render(<VAEmbed onClose={onClose} />);
    fireEvent.click(screen.getByText('Expand'));
    fireEvent.click(screen.getByText('Close AI assistant'));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(VirtualAssistantStateSingleton.getState().fullscreenOrigin).toBeNull();
    fireEvent.click(screen.getByText('Expand'));
    unmount();
    expect(VirtualAssistantStateSingleton.getState().fullscreenOrigin).toBeNull();
  });

  it('keeps only the requesting embed fullscreen when another embed unmounts', () => {
    const { rerender } = render(
      <>
        <VAEmbed key="first" />
        <VAEmbed key="second" />
      </>
    );
    fireEvent.click(screen.getAllByText('Expand')[0]);
    const fullscreenChat = screen.getByText('Restore').closest('[data-testid="chat"]');
    expect(screen.getAllByTestId('chat').filter((chat) => chat.dataset.mode === 'fullscreen')).toEqual([fullscreenChat]);
    rerender(
      <>
        <VAEmbed key="first" />
      </>
    );
    expect(screen.getByText('Restore').closest('[data-testid="chat"]')).toBe(fullscreenChat);
    expect(VirtualAssistantStateSingleton.getState().fullscreenOrigin).toBe('panel');
    fireEvent.click(screen.getByText('Restore'));
    expect(VirtualAssistantStateSingleton.getState().fullscreenOrigin).toBeNull();
  });

  it('keeps the owning embed fullscreen when public state is written back', () => {
    render(<VAEmbed />);
    const { result } = renderHook(() => useVirtualAssistant());
    fireEvent.click(screen.getByText('Expand'));
    const fullscreenChat = screen.getByText('Restore').closest('[data-testid="chat"]');
    expect(result.current[0].fullscreenOrigin).toBe('panel');
    expect(result.current[0]).not.toHaveProperty('fullscreenOwner');

    act(() => result.current[1]({ fullscreenOrigin: 'panel' }));
    expect(screen.getByText('Restore').closest('[data-testid="chat"]')).toBe(fullscreenChat);
    act(() => result.current[1](result.current[0]));
    expect(screen.getByText('Restore').closest('[data-testid="chat"]')).toBe(fullscreenChat);
    expect(fullscreenChat).toHaveAttribute('data-mode', 'fullscreen');
    fireEvent.click(screen.getByText('Restore'));
    expect(VirtualAssistantStateSingleton.getState().fullscreenOrigin).toBeNull();
  });

  it('traps focus across loading and chat, and restores the launcher on close', async () => {
    // jsdom has no layout; make tabbable's visibility check behave like rendered controls.
    const rects = jest.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
    try {
      (useStateManager as jest.Mock).mockReturnValue({ managers: undefined });
      const { rerender } = render(
        <>
          <Launcher />
          <StandaloneFullscreenHost />
        </>
      );
      const launcher = screen.getByText('Launch (panel closed)');
      launcher.focus();
      fireEvent.click(launcher);
      const dialog = screen.getByRole('dialog', { name: 'AI assistant' });
      const loadingClose = within(dialog).getByRole('button', { name: 'Close AI assistant' });
      await waitFor(() => expect(loadingClose).toHaveFocus());

      (useStateManager as jest.Mock).mockReturnValue({
        managers: [{ model: 'selected', stateManager: {} }],
        currentModel: 'selected',
        setCurrentModel: jest.fn(),
      });
      rerender(
        <>
          <Launcher />
          <StandaloneFullscreenHost />
        </>
      );
      await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
      const draft = within(dialog).getByLabelText('Draft');
      const close = within(dialog).getByText('Close AI assistant');
      close.focus();
      fireEvent.keyDown(close, { key: 'Tab', code: 'Tab' });
      expect(draft).toHaveFocus();
      fireEvent.keyDown(draft, { key: 'Tab', code: 'Tab', shiftKey: true });
      expect(close).toHaveFocus();
      fireEvent.click(close);
      expect(launcher).toHaveFocus();
    } finally {
      rects.mockRestore();
    }
  });

  it('can dismiss loading and unavailable states', () => {
    (useStateManager as jest.Mock).mockReturnValue({ managers: undefined });
    render(
      <>
        <Launcher />
        <StandaloneFullscreenHost />
      </>
    );
    fireEvent.click(screen.getByText('Launch (panel closed)'));
    expect(screen.getByLabelText('Loading Virtual Assistant')).toBeInTheDocument();
    expect(screen.getByLabelText('Loading Virtual Assistant').closest('.va-embed--fullscreen')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Close AI assistant'));
    (useStateManager as jest.Mock).mockReturnValue({ managers: [] });
    fireEvent.click(screen.getByText('Launch (panel closed)'));
    expect(screen.getByText('No assistant is currently available.')).toBeInTheDocument();
    expect(screen.getByText('No assistant is currently available.').closest('.va-embed--fullscreen')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Close AI assistant'));
    expect(screen.queryByText('No assistant is currently available.')).not.toBeInTheDocument();
  });

  afterEach(() => {
    act(() => VirtualAssistantStateSingleton.setFullscreenOrigin(null));
  });
});
