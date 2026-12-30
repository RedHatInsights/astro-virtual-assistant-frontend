import { act, renderHook } from '@testing-library/react';
import { useClient } from '@redhat-cloud-services/ai-react-state';
import { Message as MessageType } from '@redhat-cloud-services/ai-client-state';
import { MASAdditionalAttributes, MASClient } from '@redhat-cloud-services/mas-client';

import { useMasMessageFeedback } from '../useMasMessageFeedback';

jest.mock('@redhat-cloud-services/ai-react-state');

const mockUseClient = useClient as jest.MockedFunction<typeof useClient>;

const botMessage: MessageType<MASAdditionalAttributes> = {
  id: 'message-1',
  role: 'bot',
  answer: 'Here is the final answer',
  date: new Date(),
  additionalAttributes: { executionId: 'exec-1' },
};

describe('useMasMessageFeedback', () => {
  const sendMessageFeedback = jest.fn().mockResolvedValue({});

  beforeEach(() => {
    sendMessageFeedback.mockClear();
    mockUseClient.mockReturnValue({ sendMessageFeedback } as unknown as MASClient);
  });

  it('hides thumbs on user messages', () => {
    const { result } = renderHook(() =>
      useMasMessageFeedback({ ...botMessage, role: 'user', answer: 'Hi' }, 'conversation-1')
    );
    expect(result.current.messageActions).toBeUndefined();
  });

  it('sends the rating, category, and comment for the reply execution', async () => {
    const { result } = renderHook(() => useMasMessageFeedback(botMessage, 'conversation-1'));

    act(() => {
      result.current.messageActions?.positive.onClick?.({} as never);
    });
    await act(async () => {
      result.current.userFeedbackForm?.onSubmit?.('Accurate', 'Very clear');
    });

    expect(sendMessageFeedback).toHaveBeenCalledWith('conversation-1', 'exec-1', {
      rating: 'positive',
      categories: ['accurate'],
      comment: 'Very clear',
    });
    expect(result.current.feedbackCompleted?.title).toBe('Thank you.');
    expect(result.current.messageActions?.positive.isDisabled).toBe(true);
    expect(result.current.messageActions?.negative.isDisabled).toBe(false);
  });

  it('disables only the rating already stored on the reply', () => {
    const { result } = renderHook(() =>
      useMasMessageFeedback(
        { ...botMessage, additionalAttributes: { executionId: 'exec-1', feedbackRating: 'positive' } },
        'conversation-1'
      )
    );

    expect(result.current.messageActions?.positive.isDisabled).toBe(true);
    expect(result.current.messageActions?.positive.isClicked).toBe(true);
    expect(result.current.messageActions?.negative.isDisabled).toBe(false);
  });

  it('lets the other thumb replace a rating that was already given', async () => {
    const { result } = renderHook(() =>
      useMasMessageFeedback(
        { ...botMessage, additionalAttributes: { executionId: 'exec-1', feedbackRating: 'positive' } },
        'conversation-1'
      )
    );

    act(() => {
      result.current.messageActions?.negative.onClick?.({} as never);
    });
    await act(async () => {
      result.current.userFeedbackForm?.onSubmit?.('Confusing', '');
    });

    expect(sendMessageFeedback).toHaveBeenCalledWith('conversation-1', 'exec-1', {
      rating: 'negative',
      categories: ['confusing'],
    });
    expect(result.current.messageActions?.positive.isDisabled).toBe(false);
    expect(result.current.messageActions?.negative.isDisabled).toBe(true);
  });

  it('falls back to the message id when the turn has no execution id', async () => {
    const { result } = renderHook(() =>
      useMasMessageFeedback({ ...botMessage, additionalAttributes: {} }, 'conversation-1')
    );

    act(() => {
      result.current.messageActions?.negative.onClick?.({} as never);
    });
    await act(async () => {
      result.current.userFeedbackForm?.onSubmit?.();
    });

    expect(sendMessageFeedback).toHaveBeenCalledWith('conversation-1', 'message-1', {
      rating: 'negative',
    });
  });
});
