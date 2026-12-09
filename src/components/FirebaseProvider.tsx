import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  getRedirectResult,
  inMemoryPersistence,
  onAuthStateChanged,
  setPersistence,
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
  const inIframe = !isTopLevelWindow();

  if (code === 'auth/popup-closed-by-user' || rawMsg.includes('popup-closed-by-user')) {
    return {
      code: 'auth/popup-closed-by-user',
      message: inIframe
        ? 'Jendela login Google tertutup sebelum selesai (sering diblokir di mode pratinjau/iframe atau cookie pihak ketiga). Klik "Buka di Tab Baru" lalu coba Masuk Cloud. [auth/popup-closed-by-user]'
        : 'Jendela login Google ditutup sebelum selesai. Coba klik Masuk Cloud lagi atau gunakan Login Mode Redirect. [auth/popup-closed-by-user]',
    };
  }
  if (code === 'auth/cancelled-popup-request' || rawMsg.includes('cancelled-popup-request')) {
    return {
      code: 'auth/cancelled-popup-request',
      message:
        'Permintaan login sebelumnya dibatalkan. Silakan klik Masuk Cloud sekali lagi. [auth/cancelled-popup-request]',
    };
  }
  if (code === 'auth/popup-blocked' || rawMsg.includes('popup-blocked')) {
    return {
      code: 'auth/popup-blocked',
      message: inIframe
        ? 'Pop-up login Google diblokir di pratinjau ini. Klik "Buka di Tab Baru" atau izinkan pop-up di browser. [auth/popup-blocked]'
        : 'Pop-up login Google diblokir browser. Izinkan pop-up atau klik Login Mode Redirect. [auth/popup-blocked]',
    };
  }
  if (code === 'auth/unauthorized-domain' || rawMsg.includes('unauthorized-domain')) {
    return {
      code: 'auth/unauthorized-domain',
      message: `Domain "${host}" belum terdaftar di Authorized Domains Firebase Console (Authentication → Settings → Authorized domains). [auth/unauthorized-domain]`,
    };
  }
  if (code === 'auth/operation-not-allowed' || rawMsg.includes('operation-not-allowed')) {
    return {
      code: 'auth/operation-not-allowed',
      message:
        'Login Google belum diaktifkan di Firebase Authentication. Aktifkan provider Google di Firebase Console. [auth/operation-not-allowed]',
    };
  }
  if (
    code === 'auth/operation-not-supported-in-this-environment' ||
    rawMsg.includes('operation-not-supported-in-this-environment')
  ) {
    return {
      code: 'auth/operation-not-supported-in-this-environment',
      message: inIframe
        ? 'Lingkungan pratinjau/browser saat ini tidak mendukung pop-up login. Klik "Buka di Tab Baru" di Chrome/Safari. [auth/operation-not-supported-in-this-environment]'
        : 'Browser/mode aplikasi saat ini tidak mendukung pop-up login. Gunakan Login Mode Redirect atau buka di Chrome/Safari. [auth/operation-not-supported-in-this-environment]',
    };
  }
  if (code === 'auth/network-request-failed' || rawMsg.includes('network-request-failed')) {
    return {
      code: 'auth/network-request-failed',
      message:
        'Koneksi internet bermasalah saat menghubungi Google/Firebase. Periksa jaringan lalu coba lagi. [auth/network-request-failed]',
    };
  }
  if (code === 'auth/web-storage-unsupported' || rawMsg.includes('web-storage-unsupported')) {
    return {
      code: 'auth/web-storage-unsupported',
      message:
        'Cookie/penyimpanan browser diblokir (sering terjadi di mode Incognito atau blokir cookie pihak ketiga). Aktifkan cookie atau buka di tab Chrome biasa. [auth/web-storage-unsupported]',
    };
  }
  if (code === 'auth/internal-error' || rawMsg.includes('internal-error')) {
    return {
      code: 'auth/internal-error',
      message: inIframe
        ? 'Browser membatasi komunikasi pop-up/cookie lintas situs di dalam pratinjau. Klik "Buka di Tab Baru" lalu login ulang. [auth/internal-error]'
        : 'Terjadi gangguan internal saat autentikasi Google (sering karena cookie pihak ketiga diblokir atau pop-up terputus). Coba Login Mode Redirect atau aktifkan cookie pihak ketiga. [auth/internal-error]',
    };
  }
  if (
    code === 'auth/invalid-api-key' ||
    code === 'auth/app-not-authorized' ||
    code === 'auth/api-key-not-valid'
  ) {
    return {
      code,
      message: `Konfigurasi API Key / proyek Firebase tidak cocok (${code}). Periksa pengaturan Firebase Console.`,
    };
  }
  if (code === 'auth/too-many-requests') {
    return {
      code,
      message:
        'Terlalu banyak percobaan login dalam waktu singkat. Tunggu 1–2 menit lalu coba lagi. [auth/too-many-requests]',
    };
  }

  return {
    code,
    message: rawMsg
      ? `${rawMsg}${code && !rawMsg.includes(code) ? ` [${code}]` : ''}`
      : `Gagal masuk dengan akun Google.${code ? ` [${code}]` : ''}`,
  };
}

async function ensureUsablePersistence(): Promise<void> {
  try {
    await setPersistence(auth, browserLocalPersistence);
  } catch {
    try {
      await setPersistence(auth, browserSessionPersistence);
    } catch {
      await setPersistence(auth, inMemoryPersistence).catch(() => {});
    }
  }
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
      await ensureUsablePersistence();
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

      // Retry once with fallback persistence if browser blocks local IndexedDB/cookie storage
      if (formatted.code === 'auth/web-storage-unsupported') {
        try {
          await setPersistence(auth, browserSessionPersistence).catch(() =>
            setPersistence(auth, inMemoryPersistence),
          );
          await signInWithPopup(auth, googleProvider);
          return;
        } catch (retryErr) {
          setAuthError(formatFirebaseAuthError(retryErr).message);
          return;
        }
      }

      const shouldAutoRedirect =
        canUseRedirectFallback &&
        (formatted.code === 'auth/popup-blocked' ||
          formatted.code === 'auth/operation-not-supported-in-this-environment' ||
          formatted.code === 'auth/internal-error');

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
