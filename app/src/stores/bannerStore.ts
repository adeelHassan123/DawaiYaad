import { create } from 'zustand';

export type BannerTone = 'success' | 'info' | 'danger';

export interface Banner {
  id: number;
  title: string;
  body?: string;
  tone: BannerTone;
}

interface BannerState {
  banner: Banner | null;
  show: (title: string, body?: string, tone?: BannerTone) => void;
  dismiss: () => void;
}

let nextId = 1;
let timer: ReturnType<typeof setTimeout> | undefined;

export const useBannerStore = create<BannerState>((set) => ({
  banner: null,
  show: (title, body, tone = 'info') => {
    if (timer) clearTimeout(timer);
    set({ banner: { id: nextId++, title, body, tone } });
    timer = setTimeout(() => set({ banner: null }), 4000);
  },
  dismiss: () => {
    if (timer) clearTimeout(timer);
    set({ banner: null });
  },
}));

export function showToast(title: string, body?: string, tone: BannerTone = 'success') {
  useBannerStore.getState().show(title, body, tone);
}
