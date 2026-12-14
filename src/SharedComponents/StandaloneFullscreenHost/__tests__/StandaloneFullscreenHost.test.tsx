import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import StandaloneFullscreenHost from '../StandaloneFullscreenHost';
import useStateManager from '../../../aiClients/useStateManager';
import { VirtualAssistantStateSingleton, useIsOpen, useOpenFullscreen } from '../../../utils/VirtualAssistantStateSingleton';

jest.mock('@patternfly/chatbot', () => ({ ChatbotDisplayMode: { fullscreen: 'fullscreen' } }));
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
  }: {
    setOpen: (value: boolean) => void;
    displayMode: string;
    showFullscreenToggle: boolean;
    currentModel: string;
  }) => (
    <div data-testid="chat" data-mode={displayMode} data-toggle={String(showFullscreenToggle)} data-model={currentModel}>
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
    VirtualAssistantStateSingleton.setStandaloneFullscreenOpen(false);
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
    expect(VirtualAssistantStateSingleton.getState().isStandaloneFullscreenOpen).toBe(false);
    expect(screen.getByText('Launch (panel closed)')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Launch (panel closed)'));
    expect(screen.getByTestId('chat')).toBeInTheDocument();
  });

  it('honors requests made before mount and preserves an already open panel', () => {
    VirtualAssistantStateSingleton.setIsOpen(true);
    VirtualAssistantStateSingleton.setStandaloneFullscreenOpen(true);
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
    fireEvent.click(screen.getByText('Close AI assistant'));
    (useStateManager as jest.Mock).mockReturnValue({ managers: [] });
    fireEvent.click(screen.getByText('Launch (panel closed)'));
    expect(screen.getByText('No assistant is currently available.')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Close AI assistant'));
    expect(screen.queryByText('No assistant is currently available.')).not.toBeInTheDocument();
  });

  afterEach(() => {
    act(() => VirtualAssistantStateSingleton.setStandaloneFullscreenOpen(false));
  });
});
