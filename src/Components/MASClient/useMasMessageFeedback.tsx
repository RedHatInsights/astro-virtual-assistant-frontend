import React, { useMemo, useState } from 'react';
import { ActionProps, MessageProps } from '@patternfly/chatbot';
import { useClient } from '@redhat-cloud-services/ai-react-state';
import { Message as MessageType } from '@redhat-cloud-services/ai-client-state';
import { FeedbackCategory, MASAdditionalAttributes, MASClient, MessageRating } from '@redhat-cloud-services/mas-client';

import { FeedbackState } from '../UniversalChatbot/types';

const positiveQuickResponses = ['Solved my issue', 'Easy to understand', 'Accurate'];
const negativeQuickResponses = ["Didn't solve my issue", 'Confusing', 'Inaccurate'];

const categoryByLabel: Record<string, FeedbackCategory> = {
  'Solved my issue': 'solved_my_issue',
  'Easy to understand': 'easy_to_understand',
  Accurate: 'accurate',
  "Didn't solve my issue": 'did_not_solve_my_issue',
  Confusing: 'confusing',
  Inaccurate: 'inaccurate',
};

interface UseMasMessageFeedbackReturn {
  messageActions: { [key: string]: ActionProps } | undefined;
  userFeedbackForm: MessageProps['userFeedbackForm'] | undefined;
  feedbackCompleted: MessageProps['userFeedbackComplete'] | undefined;
}

export function useMasMessageFeedback(
  message: MessageType<MASAdditionalAttributes>,
  conversationId?: string
): UseMasMessageFeedbackReturn {
  const client = useClient<MASClient>();
  const [submittedRating, setSubmittedRating] = useState<MessageRating | undefined>();
  const savedRating = submittedRating ?? message.additionalAttributes?.feedbackRating;
  const [feedbackState, setFeedbackState] = useState<FeedbackState>({
    positive: undefined,
    sent: false,
    sending: false,
    detailOpened: false,
    freeFormValue: '',
    showFeedbackCompleted: false,
  });

  async function handleFeedbackSubmit(isPositive: boolean, quickResponse = '', freeFormResponse = '') {
    const executionId = message.additionalAttributes?.executionId ?? message.id;
    const rating: MessageRating = isPositive ? 'positive' : 'negative';
    if (feedbackState.sending || !conversationId || !executionId || savedRating === rating) {
      return;
    }

    const category = categoryByLabel[quickResponse];
    try {
      setFeedbackState((prev) => ({ ...prev, sending: true }));
      await client.sendMessageFeedback(conversationId, executionId, {
        rating,
        ...(category ? { categories: [category] } : {}),
        ...(freeFormResponse ? { comment: freeFormResponse } : {}),
      });
      setSubmittedRating(rating);
      setFeedbackState((prev) => ({
        ...prev,
        positive: isPositive,
        sent: true,
        sending: false,
        detailOpened: false,
        showFeedbackCompleted: true,
      }));
    } catch (error) {
      console.error('Error sending feedback:', error);
      setFeedbackState((prev) => ({ ...prev, sending: false }));
    }
  }

  const messageActions = useMemo<{ [key: string]: ActionProps } | undefined>(() => {
    if (message.role === 'user') {
      return undefined;
    }

    return {
      positive: {
        onClick: () => setFeedbackState((prev) => ({ ...prev, positive: true, detailOpened: true })),
        isDisabled: savedRating === 'positive' || feedbackState.sending,
        isClicked: savedRating === 'positive',
        id: `positive-feedback-${message.id}`,
      },
      negative: {
        onClick: () => setFeedbackState((prev) => ({ ...prev, positive: false, detailOpened: true })),
        isDisabled: savedRating === 'negative' || feedbackState.sending,
        isClicked: savedRating === 'negative',
        id: `negative-feedback-${message.id}`,
      },
    };
  }, [message, savedRating, feedbackState.sending]);

  const userFeedbackForm = useMemo<MessageProps['userFeedbackForm'] | undefined>(() => {
    if (!feedbackState.detailOpened || feedbackState.positive === undefined) {
      return undefined;
    }
    return {
      className: 'mas-message-feedback',
      quickResponses: (feedbackState.positive ? positiveQuickResponses : negativeQuickResponses).map((response) => ({
        content: response,
        id: response,
      })),
      hasTextArea: true,
      onSubmit: (quickResponse, freeFormResponse) => {
        if (feedbackState.positive === undefined) {
          return;
        }
        handleFeedbackSubmit(feedbackState.positive, quickResponse, freeFormResponse);
      },
      onClose: () => {
        setFeedbackState((prev) => ({ ...prev, detailOpened: false }));
      },
      title: feedbackState.positive ? 'Thank you. Any more feedback?' : 'Thank you. How can we improve?',
      submitWord: 'Send feedback',
      children: (
        <p className="user-feedback-form__privacy-statement">
          Do not share any personal or other sensitive information in your feedback. Feedback may be used to improve Red Hat&apos;s products or
          services. For more information about Red Hat&apos;s privacy practices, please refer to the{' '}
          <a href="https://www.redhat.com/en/about/privacy-policy" target="_blank" rel="noopener noreferrer">
            Red Hat Privacy Statement
          </a>
          .
        </p>
      ),
    };
  }, [feedbackState.detailOpened, feedbackState.positive]);

  const feedbackCompleted = useMemo<MessageProps['userFeedbackComplete'] | undefined>(() => {
    if (!feedbackState.showFeedbackCompleted) {
      return undefined;
    }
    return {
      className: 'mas-message-feedback',
      onClose: () => {
        setFeedbackState((prev) => ({ ...prev, showFeedbackCompleted: false }));
      },
      id: 'mas-user-feedback-complete-message',
      title: 'Thank you.',
      body: (
        <div data-tracking-id="mas-user-feedback-complete-message">
          <div>We appreciate your input.</div>
          <div> It helps us improve this experience.</div>
        </div>
      ),
    };
  }, [feedbackState.showFeedbackCompleted]);

  return {
    messageActions,
    userFeedbackForm,
    feedbackCompleted,
  };
}
