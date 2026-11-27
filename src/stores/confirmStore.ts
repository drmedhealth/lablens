import { create } from "zustand";

export interface ConfirmOptions {
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Destructive styling for the confirm button (default true). */
  destructive?: boolean;
  /** When set, the user must type this exact text before confirming. */
  typedConfirmation?: string;
}

interface PendingConfirm extends ConfirmOptions {
  resolve: (confirmed: boolean) => void;
}

interface ConfirmState {
  pending: PendingConfirm | null;
  request: (options: ConfirmOptions) => Promise<boolean>;
  settle: (confirmed: boolean) => void;
}

/** One accessible confirm dialog for the whole app (never `window.confirm`). */
export const useConfirmStore = create<ConfirmState>()((set, get) => ({
  pending: null,
  request: (options) =>
    new Promise<boolean>((resolve) => {
      // A newer request cancels an older, unanswered one.
      get().pending?.resolve(false);
      set({ pending: { ...options, resolve } });
    }),
  settle: (confirmed) => {
    const pending = get().pending;
    set({ pending: null });
    pending?.resolve(confirmed);
  },
}));

/** Asks the user to confirm; resolves true only on an explicit confirm. */
export function confirmAction(options: ConfirmOptions): Promise<boolean> {
  return useConfirmStore.getState().request(options);
}
