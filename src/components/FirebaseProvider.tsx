import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from '../firebase';

interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  authBusy: boolean;
  authError: string | null;
  canUseRedirectFallback: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithGoogleRedirect: () => Promise<void>;
  signOutUser: () => Promise<void>;
  clearAuthError: () => void;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

function isTopLevelWindow(): boolean {
  try {
    return typeof window !== 'undefined' && window.self === window.top;
  } catch {
    return false;
  }
}

function formatFirebaseAuthError(err: unknown): { code: string; message: string } {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const rawMsg = err instanceof Error ? err.message : String(err || '');
  const host = typeof window !== 'undefined' ? window.location.hostname : '';

  if (code === 'auth/popup-closed-by-user' || rawMsg.includes('popup-closed-by-user')) {
    return {
      code: 'auth/popup-closed-by-user',
      message:
        'Jendela login Google ditutup sebelum selesai. Coba klik Masuk Cloud lagi dan pilih akun Google Anda hingga selesai.',
    };
  }
  if (code === 'auth/cancelled-popup-request' || rawMsg.includes('cancelled-popup-request')) {
    return {
      code: 'auth/cancelled-popup-request',
      message: 'Permintaan login sebelumnya dibatalkan. Silakan klik Masuk Cloud sekali lagi.',
    };
  }
  if (code === 'auth/popup-blocked' || rawMsg.includes('popup-blocked')) {
    return {
      code: 'auth/popup-blocked',
      message:
        'Pop-up login Google diblokir browser. Izinkan pop-up untuk situs ini atau gunakan tombol Login Mode Redirect.',
    };
  }
  if (code === 'auth/unauthorized-domain' || rawMsg.includes('unauthorized-domain')) {
    return {
      code: 'auth/unauthorized-domain',
      message: `Domain "${host}" belum terdaftar di Authorized Domains Firebase Console (Authentication → Settings → Authorized domains).`,
    };
  }
  if (code === 'auth/operation-not-allowed' || rawMsg.includes('operation-not-allowed')) {
    return {
      code: 'auth/operation-not-allowed',
      message:
        'Login Google belum diaktifkan di Firebase Authentication. Aktifkan provider Google di Firebase Console.',
    };
  }
  if (
    code === 'auth/operation-not-supported-in-this-environment' ||
    rawMsg.includes('operation-not-supported-in-this-environment')
  ) {
    return {
      code: 'auth/operation-not-supported-in-this-environment',
      message:
        'Browser/mode aplikasi saat ini tidak mendukung pop-up login. Gunakan browser Chrome/Safari atau Login Mode Redirect.',
    };
  }
  if (code === 'auth/network-request-failed' || rawMsg.includes('network-request-failed')) {
    return {
      code: 'auth/network-request-failed',
      message: 'Koneksi internet bermasalah saat menghubungi Google/Firebase. Periksa jaringan lalu coba lagi.',
    };
  }
  if (code === 'auth/web-storage-unsupported' || rawMsg.includes('web-storage-unsupported')) {
    return {
      code: 'auth/web-storage-unsupported',
      message:
        'Penyimpanan cookie/storage browser diblokir (sering terjadi di mode Incognito atau blokir cookie pihak ketiga). Aktifkan cookie lalu coba lagi.',
    };
  }

  return {
    code,
    message: rawMsg || 'Gagal masuk dengan akun Google.',
  };
}

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const canUseRedirectFallback = isTopLevelWindow();

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (!active) return;
      setUser(firebaseUser);
      setAuthReady(true);
    });

    getRedirectResult(auth).catch((err) => {
      if (!active) return;
      const formatted = formatFirebaseAuthError(err);
      if (formatted.code) {
        setAuthError(formatted.message);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const signInWithGoogleRedirect = async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err).message);
      setAuthBusy(false);
    }
  };

  const signInWithGoogle = async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const formatted = formatFirebaseAuthError(err);
      const shouldAutoRedirect =
        canUseRedirectFallback &&
        (formatted.code === 'auth/popup-blocked' ||
          formatted.code === 'auth/operation-not-supported-in-this-environment');

      if (shouldAutoRedirect) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          setAuthError(formatFirebaseAuthError(redirectErr).message);
        }
      } else {
        setAuthError(formatted.message);
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const signOutUser = async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      await signOut(auth);
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err).message);
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <FirebaseContext.Provider
      value={{
        user,
        authReady,
        authBusy,
        authError,
        canUseRedirectFallback,
        signInWithGoogle,
        signInWithGoogleRedirect,
        signOutUser,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
};

export function useFirebaseAuth(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebaseAuth must be used inside FirebaseProvider');
  }
  return ctx;
}
