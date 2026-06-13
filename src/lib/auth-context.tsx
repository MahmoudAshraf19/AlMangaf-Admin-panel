import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  type User,
} from "firebase/auth";
import { doc, getDoc, setDoc, Timestamp } from "firebase/firestore";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { getFirebaseAuth, getFirebaseDb } from "./firebase";
import type { UserProfile, RoleId } from "./types";

interface AuthState {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  hasRole: (...roles: RoleId[]) => boolean;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const auth = getFirebaseAuth();
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        try {
          const snap = await getDoc(doc(getFirebaseDb(), "users", u.uid));
          if (snap.exists()) {
            setProfile({ userId: u.uid, ...(snap.data() as Omit<UserProfile, "userId">) });
          } else if (u.email === "almangaf@gmail.com") {
            // Auto-create profile for the owner if it doesn't exist
            const newProfile: UserProfile = {
              userId: u.uid,
              fullName: "Admin Owner",
              email: u.email,
              roleId: "admin",
              departmentId: null,
              isActive: true,
              createdAt: Timestamp.now(),
              updatedAt: Timestamp.now(),
            };
            await setDoc(doc(getFirebaseDb(), "users", u.uid), newProfile);
            setProfile(newProfile);
          } else {
            setProfile(null);
          }
        } catch (err) {
          console.error("Failed to load profile", err);
          setProfile(null);
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      user,
      profile,
      loading,
      signIn: async (email, password) => {
        await signInWithEmailAndPassword(getFirebaseAuth(), email, password);
      },
      signOut: async () => {
        await fbSignOut(getFirebaseAuth());
      },
      hasRole: (...roles) => !!profile && roles.includes(profile.roleId),
      isAdmin: profile?.roleId === "admin",
    }),
    [user, profile, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
