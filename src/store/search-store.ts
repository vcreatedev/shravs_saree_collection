import { create } from "zustand";

/** Whether the site search overlay (components/search-overlay.tsx) is open; the header's search icon
 * and the 404 page open it. */
type SearchState = { open: boolean; show: () => void; close: () => void };

export const useSearchStore = create<SearchState>()((set) => ({
  open: false,
  show: () => set({ open: true }),
  close: () => set({ open: false }),
}));
