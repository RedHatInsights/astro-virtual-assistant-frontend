import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import StandaloneFullscreenHost from '../StandaloneFullscreenHost';
import VAEmbed from '../../VAEmbed/VAEmbed';
import useStateManager from '../../../aiClients/useStateManager';
import { VirtualAssistantStateSingleton, useIsOpen, useOpenFullscreen } from '../../../utils/VirtualAssistantStateSingleton';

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
