// v2
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { ADMIN_EMAIL, auth, db } from '../lib/firebase';
import type { Rider } from '../types';

export type StaffRole = 'admin' | 'rider' | 'unverified_admin' | 'unauthorized' | null;

interface AuthContextValue {
  user: User | null;
  role: StaffRole;
  riderProfile: Rider | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  sendReset: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshAuthRole: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<StaffRole>(null);
  const [riderProfile, setRiderProfile] = useState<Rider | null>(null);
  const [loading, setLoading] = useState(true);

  const resolveRole = useCallback(async (u: User | null) => {
    if (!u) {
      setRole(null);
      setRiderProfile(null);
      return;
    }

    // Check bootstrapped admin email
    if (u.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
      if (!u.emailVerified) {
        try {
          await u.reload();
        } catch {
          // ignore network errors on reload
        }
      }
      if (u.emailVerified) {
        try {
          const tokenResult = await u.getIdTokenResult();
          if (!tokenResult.claims.email_verified) {
            await u.getIdToken(true);
          }
        } catch {
          // ignore token refresh failure
        }
        setRole('admin');
        setRiderProfile(null);
        return;
      } else {
        // Also check /admins/{uid} doc in case explicitly provisioned
        try {
          const adminDoc = await getDoc(doc(db, 'admins', u.uid));
          if (adminDoc.exists()) {
            setRole('admin');
            setRiderProfile(null);
            return;
          }
        } catch {
          // ignore
        }
        setRole('unverified_admin');
        setRiderProfile(null);
        return;
      }
    }

    // Check /admins/{uid}
    try {
      const adminDoc = await getDoc(doc(db, 'admins', u.uid));
      if (adminDoc.exists()) {
        setRole('admin');
        setRiderProfile(null);
        return;
      }
    } catch {
      // ignore
    }

    // Check /riders/{uid}
    try {
      const riderSnap = await getDoc(doc(db, 'riders', u.uid));
      if (riderSnap.exists()) {
        const riderData = { id: riderSnap.id, ...(riderSnap.data() as Omit<Rider, 'id'>) };
        if (riderData.active) {
          setRole('rider');
          setRiderProfile(riderData);
          return;
        }
      }
    } catch {
      // ignore
    }

    setRole('unauthorized');
    setRiderProfile(null);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      await resolveRole(u);
      setLoading(false);
    });
    return unsub;
  }, [resolveRole]);

  const signIn = async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    if (cred.user.emailVerified) {
      await cred.user.getIdToken(true);
    }
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
  };

  const sendReset = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const resendVerification = async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  };

  const refreshAuthRole = async () => {
    if (auth.currentUser) {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      const updated = auth.currentUser;
      setUser(updated);
      await resolveRole(updated);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        riderProfile,
        loading,
        signIn,
        signOut,
        sendReset,
        resendVerification,
        refreshAuthRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
