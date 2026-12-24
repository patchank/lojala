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

  const handleIncomingEvent = useCallback(
    (incoming: LiveLoyaltyEvent | null) => {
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
    [router]
  );

  // Primary channel: real-time Firestore onSnapshot on users/{uid}.
  // Automatic first-party fallback: if an ad-blocker/privacy shield blocks
  // firestore.googleapis.com, gently polls /api/auth/live-event while tab is visible.
  useEffect(() => {
    const uid = profile?.uid;
    if (!uid) return;

    const auth = getFirebaseAuth();
    const db = getFirebaseDb();

    let cancelled = false;
    let syncedCustomToken = false;
    let firestoreConnected = false;
    let unsubscribeSnapshot: (() => void) | null = null;
    let unsubscribeAuth: (() => void) | null = null;
    let fallbackIntervalId: number | null = null;
    let connectTimeoutId: number | null = null;

    const stopFallbackPolling = () => {
      if (fallbackIntervalId !== null) {
        window.clearInterval(fallbackIntervalId);
        fallbackIntervalId = null;
      }
    };

    const startFallbackPolling = () => {
      if (cancelled || firestoreConnected || fallbackIntervalId !== null) return;

      const pollOnce = async () => {
        if (cancelled || firestoreConnected) return;
        if (document.visibilityState !== "visible") return;
        const currentPath = pathnameRef.current || "/";
        if (currentPath.startsWith("/staff") || currentPath.startsWith("/admin")) {
          return;
        }
        try {
          const res = await fetch("/api/auth/live-event", {
            cache: "no-store",
          });
          if (!res.ok || cancelled) return;
          const data = await res.json();
          handleIncomingEvent((data.event as LiveLoyaltyEvent | null) ?? null);
        } catch {
          // Ignore transient network failures
        }
      };

      fallbackIntervalId = window.setInterval(pollOnce, 3500);
    };

    if (!auth || !db) {
      startFallbackPolling();
      return () => {
        cancelled = true;
        stopFallbackPolling();
      };
    }

    // If Firestore hasn't delivered its initial snapshot within 4.5s
    // (e.g. blocked by uBlock/Brave Shields), enable first-party fallback automatically.
    connectTimeoutId = window.setTimeout(() => {
      if (!firestoreConnected) {
        startFallbackPolling();
      }
    }, 4500);

    const attachListener = (activeUid: string) => {
      if (unsubscribeSnapshot) {
        unsubscribeSnapshot();
        unsubscribeSnapshot = null;
      }

      let initialized = false;
      const userDocRef = doc(db, "users", activeUid);

      unsubscribeSnapshot = onSnapshot(
        userDocRef,
        (snap) => {
          firestoreConnected = true;
          stopFallbackPolling();

          if (!snap.exists()) return;
          const data = snap.data() as Partial<UserProfile>;
          const incoming = data.lastLoyaltyEvent ?? null;

          if (!initialized) {
            initialized = true;
            if (incoming?.eventId) {
              lastSeenEventIdRef.current = incoming.eventId;
            }
            return;
          }

          handleIncomingEvent(incoming);
        },
        () => {
          // Firestore channel blocked (e.g. ad-blocker) — fall back silently to first-party route
          startFallbackPolling();
        }
      );
    };

    unsubscribeAuth = onAuthStateChanged(auth, async (fbUser) => {
      if (cancelled) return;

      if (fbUser && fbUser.uid === uid) {
        attachListener(uid);
        return;
      }

      if (!syncedCustomToken) {
        syncedCustomToken = true;
        try {
          const res = await fetch("/api/auth/custom-token", {
            cache: "no-store",
          });
          if (!res.ok || cancelled) {
            startFallbackPolling();
            return;
          }
          const data = await res.json();
          if (data.customToken && !cancelled) {
            await signInWithCustomToken(auth, data.customToken as string);
          }
        } catch {
          startFallbackPolling();
        }
      }
    });

    return () => {
      cancelled = true;
      if (connectTimeoutId !== null) window.clearTimeout(connectTimeoutId);
      stopFallbackPolling();
      if (unsubscribeAuth) unsubscribeAuth();
      if (unsubscribeSnapshot) unsubscribeSnapshot();
      if (dismissTimerRef.current) {
        window.clearTimeout(dismissTimerRef.current);
      }
    };
  }, [profile?.uid, handleIncomingEvent]);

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
