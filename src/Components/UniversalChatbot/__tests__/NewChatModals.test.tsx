import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useCreateNewConversation, useInitLimitation, useIsInitializing } from '@redhat-cloud-services/ai-react-state';

import ARHNewChatModal from '../../ARHClient/ARHNewChatModal';
import MASNewChatModal from '../../MASClient/MASNewChatModal';
import { UniversalChatbotContext } from '../UniversalChatbotProvider';
import { Models } from '../../../aiClients/types';

jest.mock('../useModalAppendTo', () => ({ useModalAppendTo: () => document.body }));

const mockedUseInitLimitation = useInitLimitation as jest.Mock;
const mockedUseIsInitializing = useIsInitializing as jest.Mock;
const mockedUseCreateNewConversation = useCreateNewConversation as jest.Mock;

describe.each([
  ['ARHNewChatModal', ARHNewChatModal],
  ['MASNewChatModal', MASNewChatModal],
])('%s confirmation', (_name, Modal) => {
  const createNewConversation = jest.fn().mockResolvedValue(undefined);
  const setShowNewConversationWarning = jest.fn();
  const setConversationsDrawerOpened = jest.fn();

  const buildUi = () => (
    <UniversalChatbotContext.Provider
      value={{
        currentModel: Models.ASK_RED_HAT,
        setCurrentModel: jest.fn(),
        showNewConversationWarning: true,
        setShowNewConversationWarning,
        setConversationsDrawerOpened,
        rootElementRef: { current: null },
        managers: undefined,
      }}
    >
      <Modal />
    </UniversalChatbotContext.Provider>
  );

  const renderModal = () => render(buildUi());

  beforeEach(() => {
    jest.clearAllMocks();
    mockedUseInitLimitation.mockReturnValue(undefined);
    mockedUseIsInitializing.mockReturnValue(false);
    mockedUseCreateNewConversation.mockReturnValue(createNewConversation);
  });

  it('creates a conversation and closes the drawer when confirmed with no limitation', async () => {
    renderModal();

    fireEvent.click(screen.getByText('Start new chat'));

    await waitFor(() => expect(createNewConversation).toHaveBeenCalledTimes(1));
    expect(setShowNewConversationWarning).toHaveBeenCalledWith(false);
    expect(setConversationsDrawerOpened).toHaveBeenCalledWith(false);
  });

  it('does not create a conversation when the quota is breached after the dialog opened', () => {
    const { rerender } = renderModal();

    // Quota result arrives while the dialog is already open.
    mockedUseInitLimitation.mockReturnValue({ reason: 'quota-breached' });
    // A fresh element is required, otherwise React bails out and the hook never re-reads the mock.
    rerender(buildUi());
    fireEvent.click(screen.getByText('Start new chat'));

    expect(createNewConversation).not.toHaveBeenCalled();
    expect(setShowNewConversationWarning).toHaveBeenCalledWith(false);
    expect(setConversationsDrawerOpened).not.toHaveBeenCalled();
  });
});
