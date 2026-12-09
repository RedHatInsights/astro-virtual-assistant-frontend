import React from 'react';
import { renderHook } from '@testing-library/react';
import { ChatbotDisplayMode } from '@patternfly/chatbot';
import { UniversalChatbotContext, UniversalChatbotContextType } from '../UniversalChatbotProvider';
import { useModalAppendTo } from '../useModalAppendTo';

jest.mock('@patternfly/chatbot', () => ({ ChatbotDisplayMode: { default: 'default', embedded: 'embedded' } }));

const buildWrapper = (overrides: Partial<UniversalChatbotContextType>) => {
  const value = {
    currentModel: undefined,
    setCurrentModel: jest.fn(),
    setConversationsDrawerOpened: jest.fn(),
    showNewConversationWarning: false,
    setShowNewConversationWarning: jest.fn(),
    rootElementRef: React.createRef<HTMLDivElement>(),
    managers: undefined,
    ...overrides,
  } as UniversalChatbotContextType;
  const Wrapper = ({ children }: { children: React.ReactNode }) => (
    <UniversalChatbotContext.Provider value={value}>{children}</UniversalChatbotContext.Provider>
  );
  return Wrapper;
};

describe('useModalAppendTo', () => {
  it('appends to the chatbot root element outside embedded mode', () => {
    const root = document.createElement('div');
    const rootElementRef = { current: root } as React.RefObject<HTMLDivElement>;

    const { result } = renderHook(() => useModalAppendTo(), {
      wrapper: buildWrapper({ rootElementRef, displayMode: ChatbotDisplayMode.default }),
    });

    expect(result.current).toBe(root);
  });

  it('appends to the body in embedded mode so the Help panel cannot clip it', () => {
    const root = document.createElement('div');
    const rootElementRef = { current: root } as React.RefObject<HTMLDivElement>;

    const { result } = renderHook(() => useModalAppendTo(), {
      wrapper: buildWrapper({ rootElementRef, displayMode: ChatbotDisplayMode.embedded }),
    });

    expect(result.current).toBe(document.body);
  });

  it('falls back to the body when the root element is not mounted', () => {
    const { result } = renderHook(() => useModalAppendTo(), {
      wrapper: buildWrapper({ displayMode: ChatbotDisplayMode.default }),
    });

    expect(result.current).toBe(document.body);
  });
});
