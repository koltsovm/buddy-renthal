import { create } from "zustand";

import { type AuthResponse } from "@/lib/authApi";

type AuthUser = NonNullable<AuthResponse["data"]>["user"];

interface AuthStore {
  user: AuthUser | null;
  isAuthenticated: boolean;
  login: (userData: AuthUser) => void;
  register: (userData: AuthUser) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  isAuthenticated: false,
  login: (userData: AuthUser) => {
    set({ user: userData, isAuthenticated: true });
  },
  register: (userData: AuthUser) => {
    set({ user: userData, isAuthenticated: true });
  },
  logout: () => {
    set({ user: null, isAuthenticated: false });
  },
}));
