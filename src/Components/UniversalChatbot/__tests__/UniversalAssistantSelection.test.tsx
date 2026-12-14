import React, { useRef } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import UniversalAssistantSelection from '../UniversalAssistantSelection';
import { UniversalChatbotContext, UniversalChatbotContextType } from '../UniversalChatbotProvider';
import { Models } from '../../../aiClients/types';

jest.mock('@redhat-cloud-services/frontend-components/useChrome', () => ({
  __esModule: true,
  default: () => ({ analytics: { track: jest.fn() } }),
}));

const Selection = () => {
  const rootElementRef = useRef<HTMLDivElement>(null);
  const managers = [
    { model: Models.VA, selectionTitle: 'Virtual Assistant', docsUrl: '#' },
    { model: Models.MAS, selectionTitle: 'Multi-Agent System', docsUrl: '#' },
  ] as UniversalChatbotContextType['managers'];
  return (
    <UniversalChatbotContext.Provider
      value={{
        currentModel: Models.VA,
        managers,
        rootElementRef,
        setCurrentModel: jest.fn(),
        setConversationsDrawerOpened: jest.fn(),
        setShowNewConversationWarning: jest.fn(),
        showNewConversationWarning: false,
      }}
    >
      <div ref={rootElementRef}>
        <UniversalAssistantSelection />
      </div>
    </UniversalChatbotContext.Provider>
  );
};

it('keeps the assistant menu inside a standalone fullscreen focus trap', async () => {
  render(
    <div data-va-fullscreen-dialog="true" data-testid="dialog">
      <Selection />
    </div>
  );
  fireEvent.click(screen.getByRole('button', { name: /AI Assistant:/ }));
  expect(await within(screen.getByTestId('dialog')).findByRole('listbox', { name: 'AI Model selection' })).toBeInTheDocument();
});

it('keeps the assistant menu outside clipped embedded panels', async () => {
  const { container } = render(<Selection />);
  fireEvent.click(screen.getByRole('button', { name: /AI Assistant:/ }));
  const menu = await screen.findByRole('listbox', { name: 'AI Model selection' });
  expect(container.contains(menu)).toBe(false);
});
