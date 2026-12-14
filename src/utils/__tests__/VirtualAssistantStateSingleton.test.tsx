import { act, renderHook } from '@testing-library/react';
import { VirtualAssistantStateSingleton, useFullscreenOrigin, useOpenFullscreen, useVirtualAssistant } from '../VirtualAssistantStateSingleton';

describe('standalone fullscreen state', () => {
  beforeEach(() => {
    VirtualAssistantStateSingleton.setIsOpen(false);
    VirtualAssistantStateSingleton.setFullscreenOrigin(null);
  });

  it('notifies only on transitions and keeps panel state independent', () => {
    const notify = jest.fn();
    const unsubscribe = VirtualAssistantStateSingleton.getInstance().subscribe(notify);
    const { result } = renderHook(() => ({ ...useOpenFullscreen(), origin: useFullscreenOrigin() }));
    act(() => {
      result.current.openFullscreen();
      result.current.openFullscreen();
    });
    expect(result.current.origin).toBe('standalone');
    expect(VirtualAssistantStateSingleton.getState().isOpen).toBe(false);
    expect(notify).toHaveBeenCalledTimes(1);
    act(() => VirtualAssistantStateSingleton.setFullscreenOrigin(null));
    expect(result.current.origin).toBeNull();
    expect(notify).toHaveBeenCalledTimes(2);
    act(() => result.current.openFullscreen());
    expect(result.current.origin).toBe('standalone');
    unsubscribe();
  });

  it('does not allow public state updates to acquire or forge panel ownership', () => {
    const { result } = renderHook(() => useVirtualAssistant());
    act(() => result.current[1]({ fullscreenOrigin: 'panel' }));
    expect(result.current[0].fullscreenOrigin).toBeNull();
    act(() => {
      // @ts-expect-error Panel transitions require an owner, even for direct callers.
      VirtualAssistantStateSingleton.setFullscreenOrigin('panel');
    });
    expect(result.current[0].fullscreenOrigin).toBeNull();

    const owner = Symbol('owner');
    act(() => VirtualAssistantStateSingleton.openPanelFullscreen(owner));
    act(() => {
      // @ts-expect-error The ownership token is not part of the public update type.
      result.current[1]({ fullscreenOwner: Symbol('other') });
    });
    expect(VirtualAssistantStateSingleton.getFullscreenOwner()).toBe(owner);
    act(() => VirtualAssistantStateSingleton.closePanelFullscreen(owner));
    expect(result.current[0].fullscreenOrigin).toBeNull();
  });
});
