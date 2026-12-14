import { act, renderHook } from '@testing-library/react';
import { VirtualAssistantStateSingleton, useIsStandaloneFullscreenOpen, useOpenFullscreen } from '../VirtualAssistantStateSingleton';

describe('standalone fullscreen state', () => {
  beforeEach(() => {
    VirtualAssistantStateSingleton.setIsOpen(false);
    VirtualAssistantStateSingleton.setStandaloneFullscreenOpen(false);
  });

  it('notifies only on transitions and keeps panel state independent', () => {
    const notify = jest.fn();
    const unsubscribe = VirtualAssistantStateSingleton.getInstance().subscribe(notify);
    const { result } = renderHook(() => ({ ...useOpenFullscreen(), isOpen: useIsStandaloneFullscreenOpen() }));
    act(() => {
      result.current.openFullscreen();
      result.current.openFullscreen();
    });
    expect(result.current.isOpen).toBe(true);
    expect(VirtualAssistantStateSingleton.getState().isOpen).toBe(false);
    expect(notify).toHaveBeenCalledTimes(1);
    act(() => VirtualAssistantStateSingleton.setStandaloneFullscreenOpen(false));
    expect(result.current.isOpen).toBe(false);
    expect(notify).toHaveBeenCalledTimes(2);
    act(() => result.current.openFullscreen());
    expect(result.current.isOpen).toBe(true);
    unsubscribe();
  });
});
