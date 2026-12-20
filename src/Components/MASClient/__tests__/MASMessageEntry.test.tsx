import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Message as MessageType } from '@redhat-cloud-services/ai-client-state';
import { MASAdditionalAttributes, StoredWidgetInstance } from '@redhat-cloud-services/mas-client';
import MASMessageEntry from '../MASMessageEntry';

jest.mock('../MASWidgets', () => ({
  MASWidgets: ({ widgets }: { widgets: unknown }) => (Array.isArray(widgets) && widgets.length > 0 ? <div data-testid="widgets">widgets</div> : null),
}));

jest.mock('@patternfly/chatbot', () => ({
  // Mirrors PF's DeepThinking: isLoading renders a spinner before toggleContent.
  DeepThinking: ({ toggleContent, body, isLoading }: { toggleContent: React.ReactNode; body?: React.ReactNode; isLoading?: boolean }) => (
    <div data-testid="deep-thinking">
      <div data-testid="deep-thinking-toggle">
        {isLoading && <span role="progressbar" aria-label="Thinking" />}
        {toggleContent}
      </div>
      <div data-testid="deep-thinking-body">{body}</div>
    </div>
  ),
  Message: ({
    content,
    deepThinking,
    extraContent,
  }: {
    content: string;
    deepThinking?: { toggleContent: React.ReactNode; body?: React.ReactNode; isLoading?: boolean };
    extraContent?: { beforeMainContent?: React.ReactNode; afterMainContent?: React.ReactNode };
  }) => (
    <div>
      {extraContent?.beforeMainContent && <div data-testid="before-main">{extraContent.beforeMainContent}</div>}
      {content}
      {extraContent?.afterMainContent && <div data-testid="after-main">{extraContent.afterMainContent}</div>}
      {deepThinking && (
        <div data-testid="deep-thinking-prop">
          <div data-testid="deep-thinking-toggle">
            {deepThinking.isLoading && <span role="progressbar" aria-label="Thinking" />}
            {deepThinking.toggleContent}
          </div>
          <div data-testid="deep-thinking-body">{deepThinking.body}</div>
        </div>
      )}
    </div>
  ),
}));

function botMessage(additionalAttributes?: MASAdditionalAttributes): MessageType<MASAdditionalAttributes> {
  return {
    id: 'message-1',
    role: 'bot',
    answer: 'Thinking...',
    date: new Date(),
    additionalAttributes,
  };
}

describe('MASMessageEntry thinking toggle', () => {
  it('does not render a thinking toggle without status messages', () => {
    render(<MASMessageEntry message={botMessage({ activeAgents: [] })} avatar="avatar.png" />);
    expect(screen.queryByTestId('deep-thinking')).not.toBeInTheDocument();
  });

  it('does not render a thinking toggle for user messages even with status messages', () => {
    const message: MessageType<MASAdditionalAttributes> = {
      id: 'message-user',
      role: 'user',
      answer: 'Hi',
      date: new Date(),
      additionalAttributes: { statusMessages: ['Understanding your request...'] },
    };
    render(<MASMessageEntry message={message} avatar="avatar.png" />);
    expect(screen.queryByTestId('deep-thinking')).not.toBeInTheDocument();
  });

  it('does not render a thinking toggle when isLastMessage is false, even with status messages', () => {
    render(
      <MASMessageEntry
        message={botMessage({ activeAgents: [], statusMessages: ['Understanding your request...'] })}
        avatar="avatar.png"
        isLastMessage={false}
      />
    );
    expect(screen.queryByTestId('deep-thinking')).not.toBeInTheDocument();
  });

  it('renders toggle in beforeMainContent (above answer) when completed, listing status messages', () => {
    render(
      <MASMessageEntry
        message={botMessage({
          activeAgents: [],
          statusMessages: ['Understanding your request...', 'Checking latest RHEL 9 CVEs and support ticket instructions...'],
        })}
        avatar="avatar.png"
        isLastMessage={true}
      />
    );
    // Completed (non-streaming) → DeepThinking renders in beforeMainContent, not via deepThinking prop
    expect(screen.getByTestId('before-main')).toBeInTheDocument();
    expect(screen.queryByTestId('deep-thinking-prop')).not.toBeInTheDocument();
    expect(screen.getByTestId('deep-thinking-toggle')).toHaveTextContent('Thinking');
    const body = screen.getByTestId('deep-thinking-body');
    expect(body).toHaveTextContent('Understanding your request...');
    expect(body).toHaveTextContent('Checking latest RHEL 9 CVEs and support ticket instructions...');
    expect(body.querySelector('.mas-thinking__divider')).toBeInTheDocument();
    expect(body.querySelectorAll('.mas-thinking__messages p')).toHaveLength(2);
  });

  it('shows a spinner in the toggle while streaming and uses deepThinking prop (not beforeMainContent)', () => {
    const streamingMessage: MessageType<MASAdditionalAttributes> = {
      id: 'msg-streaming',
      role: 'bot',
      answer: '',
      date: new Date(),
      additionalAttributes: { activeAgents: [], statusMessages: ['Understanding your request...'] },
    };
    render(<MASMessageEntry message={streamingMessage} avatar="avatar.png" isLastMessage={true} />);
    // Streaming → Thinking toggle goes via deepThinking prop (bottom), not beforeMainContent
    expect(screen.getByTestId('deep-thinking-prop')).toBeInTheDocument();
    expect(screen.queryByTestId('before-main')).not.toBeInTheDocument();
    // Spinner is present in the toggle label
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.getByTestId('deep-thinking-toggle')).toHaveTextContent('Thinking');
  });

  it('switches toggle to "Finished thinking" (no spinner) once the turn reaches a terminal status', () => {
    render(
      <MASMessageEntry
        message={botMessage({
          activeAgents: [],
          status: 'COMPLETED',
          statusMessages: ['Understanding your request...'],
        })}
        avatar="avatar.png"
        isLastMessage={true}
      />
    );
    expect(screen.getByTestId('deep-thinking-toggle')).toHaveTextContent('Finished thinking');
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('switches toggle to "Thinking failed" (no spinner) when the session status is FAILED', () => {
    render(
      <MASMessageEntry
        message={botMessage({
          activeAgents: [],
          status: 'FAILED',
          statusMessages: ['Understanding your request...'],
        })}
        avatar="avatar.png"
        isLastMessage={true}
      />
    );
    expect(screen.getByTestId('deep-thinking-toggle')).toHaveTextContent('Thinking failed');
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('switches toggle to "Thinking stopped" (no spinner) when the session status is CANCELLED', () => {
    render(
      <MASMessageEntry
        message={botMessage({
          activeAgents: [],
          status: 'CANCELLED',
          statusMessages: ['Understanding your request...'],
        })}
        avatar="avatar.png"
        isLastMessage={true}
      />
    );
    expect(screen.getByTestId('deep-thinking-toggle')).toHaveTextContent('Thinking stopped');
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });
});

describe('MASMessageEntry session failure guardrail', () => {
  it('shows a failure message and stops the spinner when status is FAILED, even if no answer ever streamed in', () => {
    const neverAnsweredMessage: MessageType<MASAdditionalAttributes> = {
      id: 'msg-failed',
      role: 'bot',
      answer: '',
      date: new Date(),
      additionalAttributes: { activeAgents: [], status: 'FAILED' },
    };
    render(<MASMessageEntry message={neverAnsweredMessage} avatar="avatar.png" />);
    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    expect(screen.getByText('This session has failed. Please contact the MAS team for assistance.')).toBeInTheDocument();
    // Not stuck streaming: beforeMainContent (not afterMainContent) is used once failed.
    expect(screen.getByTestId('before-main')).toBeInTheDocument();
    expect(screen.queryByTestId('after-main')).not.toBeInTheDocument();
  });

  it('does not show the failure message for non-FAILED statuses', () => {
    render(<MASMessageEntry message={botMessage({ activeAgents: [], status: 'COMPLETED' })} avatar="avatar.png" />);
    expect(screen.queryByText('Something went wrong')).not.toBeInTheDocument();
  });
});

describe('MASMessageEntry session cancellation guardrail', () => {
  it('shows a stopped message and stops the spinner when status is CANCELLED, even if no answer ever streamed in', () => {
    const neverAnsweredMessage: MessageType<MASAdditionalAttributes> = {
      id: 'msg-cancelled',
      role: 'bot',
      answer: '',
      date: new Date(),
      additionalAttributes: { activeAgents: [], status: 'CANCELLED' },
    };
    render(<MASMessageEntry message={neverAnsweredMessage} avatar="avatar.png" />);
    expect(screen.getByText('Workflow stopped')).toBeInTheDocument();
    expect(screen.getByText('You stopped this workflow before it finished. Send a new message to start another one.')).toBeInTheDocument();
    // Not stuck streaming: beforeMainContent (not afterMainContent) is used once cancelled.
    expect(screen.getByTestId('before-main')).toBeInTheDocument();
    expect(screen.queryByTestId('after-main')).not.toBeInTheDocument();
  });

  it('does not show the stopped message for non-CANCELLED statuses', () => {
    render(<MASMessageEntry message={botMessage({ activeAgents: [], status: 'COMPLETED' })} avatar="avatar.png" />);
    expect(screen.queryByText('Workflow stopped')).not.toBeInTheDocument();
  });
});

describe('MASMessageEntry widget placement', () => {
  const widgets: StoredWidgetInstance[] = [
    {
      key: 'exec-1::inv-1::w1',
      executionId: 'exec-1',
      invocationId: 'inv-1',
      widgetId: 'w1',
      revision: 1,
      envelope: { type: 'widget', widgetId: 'w1', widget: 'x', schemaVersion: '1', revision: 1, input: {} },
    },
  ];

  it('places widgets in beforeMainContent (above answer) when the turn is complete', () => {
    render(<MASMessageEntry message={botMessage({ activeAgents: [], widgets, status: 'COMPLETED' })} avatar="avatar.png" />);
    expect(screen.getByTestId('before-main')).toBeInTheDocument();
    expect(screen.queryByTestId('after-main')).not.toBeInTheDocument();
  });

  it('places widgets in afterMainContent (below spinner) while streaming', () => {
    const streamingMessage: MessageType<MASAdditionalAttributes> = {
      id: 'msg-streaming',
      role: 'bot',
      answer: '', // empty answer triggers isStreaming = true
      date: new Date(),
      additionalAttributes: { activeAgents: [], widgets },
    };
    render(<MASMessageEntry message={streamingMessage} avatar="avatar.png" />);
    expect(screen.getByTestId('after-main')).toBeInTheDocument();
    expect(screen.queryByTestId('before-main')).not.toBeInTheDocument();
  });
});
