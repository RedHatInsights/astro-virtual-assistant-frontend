import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { useAbortStream, useActiveConversation, useInProgress, useSendMessage } from '@redhat-cloud-services/ai-react-state';
import MASFooter from '../MASFooter';

jest.mock('@redhat-cloud-services/ai-react-state');
jest.mock('../../../utils/VirtualAssistantStateSingleton', () => ({
  useMessage: () => [undefined, jest.fn()],
}));
jest.mock('../MASNewChatModal', () => () => null);

jest.mock('@patternfly/chatbot', () => ({
  ChatbotFooter: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  ChatbotFootnote: () => null,
  MessageBar: ({
    hasStopButton,
    handleStopButton,
    isSendButtonDisabled,
  }: {
    hasStopButton?: boolean;
    handleStopButton?: () => void;
    isSendButtonDisabled?: boolean;
  }) => (hasStopButton ? <button aria-label="Stop" onClick={handleStopButton} /> : <button aria-label="Send" disabled={isSendButtonDisabled} />),
}));

const mockUseSendMessage = useSendMessage as jest.MockedFunction<typeof useSendMessage>;
const mockUseAbortStream = useAbortStream as jest.MockedFunction<typeof useAbortStream>;
const mockUseInProgress = useInProgress as jest.MockedFunction<typeof useInProgress>;
const mockUseActiveConversation = useActiveConversation as jest.MockedFunction<typeof useActiveConversation>;

describe('MASFooter stop/send button', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseSendMessage.mockReturnValue(jest.fn());
    mockUseAbortStream.mockReturnValue(jest.fn());
    mockUseInProgress.mockReturnValue(false);
    mockUseActiveConversation.mockReturnValue({ id: 'conv', locked: false, title: 'Conversation', messages: [], createdAt: new Date() });
  });

  it('shows the send button (not stop) when no session is in progress', () => {
    render(<MASFooter streamMessages isCompact={false} />);
    expect(screen.getByLabelText('Send')).toBeInTheDocument();
    expect(screen.queryByLabelText('Stop')).not.toBeInTheDocument();
  });

  it('shows the stop button instead of send while a session is in progress', () => {
    mockUseInProgress.mockReturnValue(true);
    render(<MASFooter streamMessages isCompact={false} />);
    expect(screen.getByLabelText('Stop')).toBeInTheDocument();
    expect(screen.queryByLabelText('Send')).not.toBeInTheDocument();
  });

  it('calls abortStream when the stop button is clicked', () => {
    const abortStream = jest.fn();
    mockUseAbortStream.mockReturnValue(abortStream);
    mockUseInProgress.mockReturnValue(true);
    render(<MASFooter streamMessages isCompact={false} />);
    fireEvent.click(screen.getByLabelText('Stop'));
    expect(abortStream).toHaveBeenCalledTimes(1);
  });

  it('disables the send button when the active conversation is locked', () => {
    mockUseActiveConversation.mockReturnValue({ id: 'conv', locked: true, title: 'Conversation', messages: [], createdAt: new Date() });
    render(<MASFooter streamMessages isCompact={false} />);
    expect(screen.getByLabelText('Send')).toBeDisabled();
  });
});
