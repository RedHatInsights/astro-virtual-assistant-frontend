import { act, renderHook } from '@testing-library/react';
import { VirtualAssistantStateSingleton, useFullscreenOrigin, useOpenFullscreen } from '../VirtualAssistantStateSingleton';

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
});
