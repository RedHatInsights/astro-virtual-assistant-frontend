import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { createClientStateManager } from '@redhat-cloud-services/ai-client-state';
import { AIStateProvider } from '@redhat-cloud-services/ai-react-state';
import { MASAdditionalAttributes, MASClient } from '@redhat-cloud-services/mas-client';
import MASFooter from '../MASFooter';
import MASMessageEntry from '../MASMessageEntry';
import UniversalMessages from '../../UniversalChatbot/UniversalMessages';
import { installResponseTiming } from '../responseTiming';

jest.unmock('@redhat-cloud-services/ai-client-state');
jest.unmock('@redhat-cloud-services/ai-react-state');
jest.mock('../MASNewChatModal', () => () => null);
jest.mock('../../UniversalChatbot/UniversalBanner', () => () => null);
jest.mock('../MASWidgets', () => ({ MASWidgets: () => <div>Widgets</div> }));
jest.mock('@patternfly/chatbot', () => ({
  ChatbotContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  MessageBox: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  ChatbotWelcomePrompt: () => null,
  ChatbotFooter: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  ChatbotFootnote: () => null,
  MessageBar: ({ onSendMessage }: { onSendMessage: (value: string) => void }) => {
    const [value, setValue] = React.useState('');
    return (
      <>
        <input
          aria-label="Prompt"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && onSendMessage(value)}
        />
        <button onClick={() => onSendMessage(value)}>Send</button>
      </>
    );
  },
  Message: ({
    content,
    isLoading,
    extraContent,
    isLiveRegion,
  }: {
    content: string;
    isLoading: boolean;
    extraContent?: { afterMainContent?: React.ReactNode };
    isLiveRegion: boolean;
  }) => (
    <div data-testid="message" data-live={String(isLiveRegion)}>
      {isLoading && <span>Loading</span>}
      {content}
      {extraContent?.afterMainContent}
    </div>
  ),
}));

describe('MAS response timing', () => {
  let now: number;
  let chunk: (value: ReturnType<typeof response>) => void;
  let resolve: (value: ReturnType<typeof response>) => void;
  let reject: (reason: Error) => void;
  let createSession: (value: { id: string }) => void;

  beforeEach(() => {
    jest.useFakeTimers();
    now = 0;
    jest.spyOn(performance, 'now').mockImplementation(() => now);
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  async function setup(newSession = false) {
    const client = {
      getConversationHistory: jest.fn(async () => []),
      createNewConversation: jest.fn(
        () =>
          new Promise<{ id: string }>((yes) => {
            createSession = yes;
          })
      ),
      sendMessage: jest.fn((_id: string, _query: string, options: { handleChunk: typeof chunk }) => {
        chunk = options.handleChunk;
        return new Promise<ReturnType<typeof response>>((yes, no) => {
          resolve = yes;
          reject = no;
        });
      }),
    } as unknown as MASClient;
    const manager = createClientStateManager<MASAdditionalAttributes, MASClient>(client);
    if (!newSession) await manager.setActiveConversationId('session');
    installResponseTiming(manager, client);
    render(
      <AIStateProvider stateManager={manager}>
        <UniversalMessages
          avatar=""
          isBannerOpen={false}
          setIsBannerOpen={() => undefined}
          scrollToBottomRef={React.createRef()}
          MessageEntryComponent={MASMessageEntry}
        />
        <MASFooter streamMessages />
      </AIStateProvider>
    );
    return manager;
  }

  const response = (answer: string, status?: string) => ({
    messageId: 'reply',
    conversationId: 'session',
    answer,
    additionalAttributes: status ? { status } : {},
  });
  const tick = (time: number) =>
    act(() => {
      now = time;
      jest.advanceTimersByTime(1000);
    });

  it('times Send and Enter from waiting through final render without resetting prior replies', async () => {
    await setup();
    fireEvent.change(screen.getByLabelText('Prompt'), { target: { value: 'First' } });
    fireEvent.click(screen.getByText('Send'));
    expect(screen.getByText('Loading')).toBeInTheDocument();
    expect(screen.getByText('Responding · 0 s')).toBeInTheDocument();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    tick(2100);
    expect(screen.getByText('Responding · 2 s')).toBeInTheDocument();
    act(() => chunk(response('Streaming')));
    tick(3200);
    expect(screen.getByText('Responding · 3 s')).toBeInTheDocument();
    expect(screen.getByText('Widgets')).toBeInTheDocument();
    act(() => chunk(response('Final chunk', 'COMPLETED')));
    expect(screen.getByText('Responding · 3 s')).toBeInTheDocument();
    now = 3800;
    await act(async () => {
      resolve(response('Final', 'COMPLETED'));
      await Promise.resolve();
    });
    expect(screen.getByText('Responded in 3.8 s', { selector: 'small' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Responded in 3.8 s');
    expect(screen.getByText('Final', { selector: '[data-testid="message"]' })).toHaveAttribute('data-live', 'false');

    now = 5000;
    fireEvent.change(screen.getByLabelText('Prompt'), { target: { value: 'Second' } });
    fireEvent.keyDown(screen.getByLabelText('Prompt'), { key: 'Enter' });
    tick(7000);
    expect(screen.getByText('Responding · 2 s')).toBeInTheDocument();
    expect(screen.getByText('Responded in 3.8 s', { selector: 'small' })).toBeInTheDocument();
    now = 7100;
    await act(async () => {
      resolve({ ...response('Second answer', 'COMPLETED'), messageId: 'second' });
      await Promise.resolve();
    });
    expect(
      within(screen.getByText('Second answer', { selector: '[data-testid="message"]' })).getByText('Responded in 2.1 s', {
        selector: 'small',
      })
    ).toBeInTheDocument();
    expect(screen.getByText('Responded in 3.8 s', { selector: 'small' })).toBeInTheDocument();
  });

  it('shows the owning placeholder while the first session is being created', async () => {
    await setup(true);
    fireEvent.change(screen.getByLabelText('Prompt'), { target: { value: 'First question' } });
    fireEvent.click(screen.getByText('Send'));
    tick(2000);
    expect(screen.getByText('First question')).toBeInTheDocument();
    expect(screen.getByText('Loading')).toBeInTheDocument();
    expect(screen.getByText('Responding · 2 s')).toBeInTheDocument();
    await act(async () => {
      createSession({ id: 'session' });
      await Promise.resolve();
    });
    expect(screen.getAllByText('First question')).toHaveLength(1);
    expect(screen.getByText('Responding · 2 s')).toBeInTheDocument();
    now = 4200;
    await act(async () => {
      resolve(response('Final', 'COMPLETED'));
      await Promise.resolve();
    });
    expect(screen.getByText('Responded in 4.2 s', { selector: 'small' })).toBeInTheDocument();
  });

  it('does not report success when a failed stream later returns a completed status', async () => {
    const manager = await setup();
    let sent!: Promise<unknown>;
    act(() => {
      sent = manager.sendMessage('Question', { stream: true });
    });
    now = 1500;
    act(() => chunk(response('Error', 'FAILED')));
    expect(screen.getByText('Failed after 1.5 s', { selector: 'small' })).toBeInTheDocument();
    now = 3000;
    await act(async () => {
      resolve(response('Error', 'COMPLETED'));
      await sent;
    });
    expect(screen.getByText('Failed after 1.5 s', { selector: 'small' })).toBeInTheDocument();
  });

  it.each([
    ['failure', 'Failed', 'Error'],
    ['cancellation', 'Cancelled', 'AbortError'],
  ])('stops on %s without reporting success', async (_case, label, name) => {
    const manager = await setup();
    let sent!: Promise<unknown>;
    act(() => {
      sent = manager.sendMessage('Question', { stream: true });
      sent.catch(() => undefined);
    });
    tick(2100);
    const error = new Error('stopped');
    error.name = name;
    await act(async () => {
      reject(error);
      await sent.catch(() => undefined);
    });
    expect(screen.getByText(`${label} after 2.1 s`, { selector: 'small' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(`${label} after 2.1 s`);
    expect(screen.queryByText(/Responded in/)).not.toBeInTheDocument();
    tick(5000);
    expect(screen.getByText(`${label} after 2.1 s`, { selector: 'small' })).toBeInTheDocument();
  });
});
