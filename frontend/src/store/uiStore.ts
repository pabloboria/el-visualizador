import { create } from 'zustand'

interface UIState {
  warRoomMode: boolean
  sidebarPeek: boolean
  headerPeek: boolean
  tickerCost: number
  setWarRoomMode: (v: boolean) => void
  setSidebarPeek: (v: boolean) => void
  setHeaderPeek: (v: boolean) => void
  setTickerCost: (v: number) => void
}

export const useUIStore = create<UIState>((set) => ({
  warRoomMode: false,
  sidebarPeek: false,
  headerPeek: false,
  tickerCost: 0,
  setWarRoomMode: (v) => set({ warRoomMode: v, sidebarPeek: false, headerPeek: false }),
  setSidebarPeek: (v) => set({ sidebarPeek: v }),
  setHeaderPeek: (v) => set({ headerPeek: v }),
  setTickerCost: (v) => set({ tickerCost: v }),
}))
