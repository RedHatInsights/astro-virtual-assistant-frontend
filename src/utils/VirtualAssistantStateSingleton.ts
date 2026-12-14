import { Dispatch, SetStateAction, useEffect, useState, useSyncExternalStore } from 'react';
import { Models } from '../aiClients/types';

// Re-export Models enum and its values for external use
export { Models } from '../aiClients/types';

// Automatically derive ModelValues from Models enum for external use
export const ModelValues = Object.freeze(
  Object.entries(Models).reduce(
    (acc, [key, value]) => ({
      ...acc,
      [key]: value,
    }),
    {} as Record<string, Models>
  )
);

export type FullscreenOrigin = 'panel' | 'standalone' | null;
type PublicFullscreenOrigin = Exclude<FullscreenOrigin, 'panel'>;

export type VirtualAssistantState = {
  isOpen: boolean;
  fullscreenOrigin: FullscreenOrigin;
  message?: string;
  currentModel?: Models;
};

const initialState: VirtualAssistantState = {
  isOpen: false,
  fullscreenOrigin: null,
};

export class VirtualAssistantStateSingleton {
  private static _instance: VirtualAssistantStateSingleton;
  private static _subs: Set<() => void> = new Set<() => void>();
  private static _state: VirtualAssistantState = initialState;
  private static _fullscreenOwner: symbol | undefined;

  public static getInstance() {
    if (!VirtualAssistantStateSingleton._instance) {
      VirtualAssistantStateSingleton._instance = new VirtualAssistantStateSingleton();
    }
    return VirtualAssistantStateSingleton._instance;
  }

  // Convenience static methods for external access
  public static setIsOpen(value: boolean) {
    VirtualAssistantStateSingleton.getInstance().isOpen = value;
  }

  public static setFullscreenOrigin(value: PublicFullscreenOrigin) {
    VirtualAssistantStateSingleton.getInstance().fullscreenOrigin = value;
  }

  public static openPanelFullscreen(owner: symbol) {
    const instance = VirtualAssistantStateSingleton.getInstance();
    VirtualAssistantStateSingleton._state.fullscreenOrigin = 'panel';
    VirtualAssistantStateSingleton._fullscreenOwner = owner;
    instance.notify();
  }

  public static closePanelFullscreen(owner: symbol) {
    const state = VirtualAssistantStateSingleton._state;
    if (state.fullscreenOrigin === 'panel' && VirtualAssistantStateSingleton._fullscreenOwner === owner) {
      VirtualAssistantStateSingleton.setFullscreenOrigin(null);
    }
  }

  public static setMessage(value: string | undefined) {
    VirtualAssistantStateSingleton.getInstance().message = value;
  }

  public static setCurrentModel(value: Models | undefined) {
    VirtualAssistantStateSingleton.getInstance().currentModel = value;
  }

  public static getState() {
    return VirtualAssistantStateSingleton._state;
  }

  public static getFullscreenOwner() {
    return VirtualAssistantStateSingleton._fullscreenOwner;
  }

  subscribe(fn: () => void) {
    VirtualAssistantStateSingleton._subs.add(fn);
    return () => {
      VirtualAssistantStateSingleton._subs.delete(fn);
    };
  }

  notify() {
    VirtualAssistantStateSingleton._subs.forEach((fn) => fn());
  }

  get message() {
    return VirtualAssistantStateSingleton._state.message;
  }

  set message(value: string | undefined) {
    VirtualAssistantStateSingleton._state.message = value;
    this.notify();
  }

  get isOpen() {
    return VirtualAssistantStateSingleton._state.isOpen;
  }

  set isOpen(value: boolean) {
    VirtualAssistantStateSingleton._state.isOpen = value;
    this.notify();
  }

  get fullscreenOrigin(): FullscreenOrigin {
    return VirtualAssistantStateSingleton._state.fullscreenOrigin;
  }

  set fullscreenOrigin(value: PublicFullscreenOrigin) {
    // JavaScript callers must also use openPanelFullscreen to acquire ownership.
    if ((value as FullscreenOrigin) === 'panel') return;
    if (this.fullscreenOrigin !== value || VirtualAssistantStateSingleton._fullscreenOwner !== undefined) {
      VirtualAssistantStateSingleton._state.fullscreenOrigin = value;
      VirtualAssistantStateSingleton._fullscreenOwner = undefined;
      this.notify();
    }
  }

  get currentModel() {
    return VirtualAssistantStateSingleton._state.currentModel;
  }

  set currentModel(value: Models | undefined) {
    VirtualAssistantStateSingleton._state.currentModel = value;
    this.notify();
  }
}

/** Request the standalone fullscreen assistant without changing the Help panel state. */
export const useOpenFullscreen = (): { openFullscreen: () => void } => ({
  openFullscreen: () => VirtualAssistantStateSingleton.setFullscreenOrigin('standalone'),
});

const subscribeToState = (callback: () => void) => VirtualAssistantStateSingleton.getInstance().subscribe(callback);
const getFullscreenOrigin = () => VirtualAssistantStateSingleton.getInstance().fullscreenOrigin;

/** Subscribe to fullscreen requests, including requests made before a host mounts. */
export const useFullscreenOrigin = (): FullscreenOrigin => useSyncExternalStore(subscribeToState, getFullscreenOrigin, () => null);

const getFullscreenOwner = () => VirtualAssistantStateSingleton.getFullscreenOwner();
export const useFullscreenOwner = (): symbol | undefined => useSyncExternalStore(subscribeToState, getFullscreenOwner, () => undefined);

export const useCurrentModel = (): [Models | undefined, Dispatch<SetStateAction<Models | undefined>>] => {
  const [currentModel, setCurrentModelState] = useState(VirtualAssistantStateSingleton.getInstance().currentModel);

  useEffect(() => {
    const unsubscribe = VirtualAssistantStateSingleton.getInstance().subscribe(() => {
      setCurrentModelState(VirtualAssistantStateSingleton.getInstance().currentModel);
    });
    return unsubscribe;
  }, []);

  const setCurrentModel = (value: SetStateAction<Models | undefined>) => {
    const newValue = typeof value === 'function' ? value(VirtualAssistantStateSingleton.getInstance().currentModel) : value;
    VirtualAssistantStateSingleton.getInstance().currentModel = newValue;
  };

  return [currentModel, setCurrentModel];
};

export const useMessage = (): [string | undefined, Dispatch<SetStateAction<string | undefined>>] => {
  const [message, setMessageState] = useState(VirtualAssistantStateSingleton.getInstance().message);

  useEffect(() => {
    const unsubscribe = VirtualAssistantStateSingleton.getInstance().subscribe(() => {
      setMessageState(VirtualAssistantStateSingleton.getInstance().message);
    });
    return unsubscribe;
  }, []);

  const setMessage = (value: SetStateAction<string | undefined>) => {
    const newValue = typeof value === 'function' ? value(VirtualAssistantStateSingleton.getInstance().message) : value;
    VirtualAssistantStateSingleton.getInstance().message = newValue;
  };

  return [message, setMessage];
};

export const useIsOpen = (): [boolean, Dispatch<SetStateAction<boolean>>] => {
  const [isOpen, setIsOpenState] = useState(VirtualAssistantStateSingleton.getInstance().isOpen);

  useEffect(() => {
    const unsubscribe = VirtualAssistantStateSingleton.getInstance().subscribe(() => {
      setIsOpenState(VirtualAssistantStateSingleton.getInstance().isOpen);
    });
    return unsubscribe;
  }, []);

  const setIsOpen = (value: SetStateAction<boolean>) => {
    const newValue = typeof value === 'function' ? value(VirtualAssistantStateSingleton.getInstance().isOpen) : value;
    VirtualAssistantStateSingleton.getInstance().isOpen = newValue;
  };

  return [isOpen, setIsOpen];
};

/**
 * Unified hook for managing all Virtual Assistant state (isOpen, message, currentModel)
 *
 * @returns tupple containing state and setState
 *
 * @example
 * const [state, setState] = useVirtualAssistant();
 *
 * // Open VA with a specific model and message
 * setState({
 *   isOpen: true,
 *   currentModel: Models.RHEL_LIGHTSPEED,
 *   message: 'How do I configure SELinux?'
 * });
 *
 * // Update only specific fields
 * setState({ isOpen: false });
 */
export const useVirtualAssistant = (): [VirtualAssistantState, (updates: Partial<VirtualAssistantState>) => void] => {
  const [state, setStateInternal] = useState<VirtualAssistantState>(VirtualAssistantStateSingleton.getState());

  useEffect(() => {
    const unsubscribe = VirtualAssistantStateSingleton.getInstance().subscribe(() => {
      setStateInternal({ ...VirtualAssistantStateSingleton.getState() });
    });
    return unsubscribe;
  }, []);

  const setState = (updates: SetStateAction<Partial<VirtualAssistantState>>) => {
    const instance = VirtualAssistantStateSingleton.getInstance();

    const newValue = typeof updates === 'function' ? updates(VirtualAssistantStateSingleton.getState()) : updates;

    if ('isOpen' in newValue && newValue.isOpen !== undefined) {
      instance.isOpen = newValue.isOpen;
    }
    if ('fullscreenOrigin' in newValue && newValue.fullscreenOrigin !== undefined && newValue.fullscreenOrigin !== 'panel') {
      instance.fullscreenOrigin = newValue.fullscreenOrigin;
    }
    if ('message' in newValue) {
      instance.message = newValue.message;
    }
    if ('currentModel' in newValue) {
      instance.currentModel = newValue.currentModel;
    }
  };

  return [state, setState];
};
