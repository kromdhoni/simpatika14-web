import { create } from 'zustand'
import type { AppUser } from '../lib/types'

interface AuthState {
  user: AppUser | null
  loading: boolean
  setUser: (user: AppUser | null) => void
  setLoading: (loading: boolean) => void
}

// Sumber kebenaran real-time tetap Firestore/Firebase Auth (onAuthStateChanged di App.tsx).
// Store ini hanya cermin state untuk dibaca komponen React tanpa prop-drilling.
export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  loading: true,
  setUser: (user) => set({ user }),
  setLoading: (loading) => set({ loading }),
}))
