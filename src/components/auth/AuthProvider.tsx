"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  onAuthStateChanged,
  signInWithCustomToken,
  signOut,
} from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import type { LiveLoyaltyEvent, UserProfile } from "@/lib/domain/types";
import { getFirebaseAuth, getFirebaseDb } from "@/lib/firebase/client";
import { LiveEventToast } from "./LiveEventToast";
import { NamePromptModal } from "./NamePromptModal";

interface AuthContextValue {
  profile: UserProfile | null;
  setProfile: (profile: UserProfile | null) => void;
  refreshProfile: () => Promise<UserProfile | null>;
  signOutUser: () => Promise<void>;
  lastLiveEvent: LiveLoyaltyEvent | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface AuthProviderProps {
  initialProfile: UserProfile | null;
  children: ReactNode;
}

export function AuthProvider({ initialProfile, children }: AuthProviderProps) {
  const [profile, setProfile] = useState<UserProfile | null>(initialProfile);
  const [liveEvent, setLiveEvent] = useState<LiveLoyaltyEvent | null>(null);
  const router = useRouter();
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  const lastSeenEventIdRef = useRef<string | null>(
    initialProfile?.lastLoyaltyEvent?.eventId ?? null
  );
  const dismissTimerRef = useRef<number | null>(null);

  // Keep profile synced if server initialProfile changes across navigations
  useEffect(() => {
    setProfile(initialProfile);
  }, [initialProfile]);

  // Real-time Firestore listener on users/{uid} so stamps, undos, and redemptions
  // push live to the customer's phone and navigate them to the business card without reloading.
  useEffect(() => {
    const uid = profile?.uid;
    if (!uid) return;

    const auth = getFirebaseAuth();
    const db = getFirebaseDb();
    if (!auth || !db) return;

    let cancelled = false;
    let syncedCustomToken = false;
    let unsubscribeSnapshot: (() => void) | null = null;
    let initialized = false;

    const attachListener = (activeUid: string) => {
      if (unsubscribeSnapshot) {
        unsubscribeSnapshot();
        unsubscribeSnapshot = null;
      }

      initialized = false;
      const userDocRef = doc(db, "users", activeUid);

      unsubscribeSnapshot = onSnapshot(
        userDocRef,
        (snap) => {
          if (!snap.exists()) {
            console.warn("[lojala live] user doc missing:", activeUid);
            return;
          }
          const data = snap.data() as Partial<UserProfile>;
          const incoming = data.lastLoyaltyEvent ?? null;

          if (!initialized) {
            initialized = true;
            if (incoming?.eventId) {
              lastSeenEventIdRef.current = incoming.eventId;
            }
            return;
          }

          if (
            !incoming?.eventId ||
            incoming.eventId === lastSeenEventIdRef.current
          ) {
            return;
          }

          lastSeenEventIdRef.current = incoming.eventId;
          setLiveEvent(incoming);

          if (dismissTimerRef.current) {
            window.clearTimeout(dismissTimerRef.current);
          }
          dismissTimerRef.current = window.setTimeout(() => {
            setLiveEvent((current) =>
              current?.eventId === incoming.eventId ? null : current
            );
          }, 7000);

          // Notify components (e.g. fullscreen QR modal) that a live event arrived
          window.dispatchEvent(
            new CustomEvent("lojala:loyalty-event", { detail: incoming })
          );

          const currentPath = pathnameRef.current || "/";
          const isStaffOrAdminRoute =
            currentPath.startsWith("/staff") || currentPath.startsWith("/admin");

          if (!isStaffOrAdminRoute && incoming.businessSlug) {
            const targetPath = `/${incoming.businessSlug}`;
            if (currentPath !== targetPath) {
              router.push(targetPath);
              window.setTimeout(() => router.refresh(), 180);
            } else {
              router.refresh();
            }
          }
        },
        (err) => {
          console.warn("[lojala live] Firestore snapshot error:", err);
        }
      );
    };

    const unsubscribeAuth = onAuthStateChanged(auth, async (fbUser) => {
      if (cancelled) return;

      if (fbUser && fbUser.uid === uid) {
        attachListener(uid);
        return;
      }

      // Server session cookie is valid, but client Firebase Auth isn't signed in yet
      // (common on mobile Safari / incognito / after reload). Sync via custom token once.
      if (!syncedCustomToken) {
        syncedCustomToken = true;
        try {
          const res = await fetch("/api/auth/custom-token", {
            cache: "no-store",
          });
          if (!res.ok || cancelled) {
            console.warn("[lojala live] custom-token HTTP error:", res.status);
            return;
          }
          const data = await res.json();
          if (data.customToken && !cancelled) {
            await signInWithCustomToken(auth, data.customToken as string);
          }
        } catch (err) {
          console.warn("[lojala live] Client auth sync failed:", err);
        }
      }
    });

    return () => {
      cancelled = true;
      unsubscribeAuth();
      if (unsubscribeSnapshot) unsubscribeSnapshot();
      if (dismissTimerRef.current) {
        window.clearTimeout(dismissTimerRef.current);
      }
    };
  }, [profile?.uid, router]);

  const refreshProfile = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) {
        setProfile(null);
        return null;
      }
      const data = await res.json();
      setProfile(data.profile as UserProfile);
      return data.profile as UserProfile;
    } catch {
      return null;
    }
  }, []);

  const signOutUser = useCallback(async () => {
    try {
      const auth = getFirebaseAuth();
      if (auth) {
        await signOut(auth);
      }
    } finally {
      await fetch("/api/auth/session", { method: "DELETE" });
      setProfile(null);
      setLiveEvent(null);
      router.push("/");
      router.refresh();
    }
  }, [router]);

  return (
    <AuthContext.Provider
      value={{
        profile,
        setProfile,
        refreshProfile,
        signOutUser,
        lastLiveEvent: liveEvent,
      }}
    >
      {children}
      {liveEvent && (
        <LiveEventToast
          event={liveEvent}
          onDismiss={() => setLiveEvent(null)}
        />
      )}
      {profile?.needsNameSetup && (
        <NamePromptModal
          onComplete={(updated) => {
            setProfile(updated);
            router.refresh();
          }}
        />
      )}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
