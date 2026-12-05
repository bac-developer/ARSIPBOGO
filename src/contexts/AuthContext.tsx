import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { OperationType, auth, db, googleProvider, handleFirestoreError } from '../firebase';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  type ApprovalStatus,
  type UserProfile,
  type UserRole,
} from '../types';

interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  nip: string;
  jabatan: string;
}

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  loading: boolean;
  needsEmailVerification: boolean;
  isProfileMissing: boolean;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (payload: RegisterPayload) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false);
  const [isProfileMissing, setIsProfileMissing] = useState(false);
  const [verificationTick, setVerificationTick] = useState(0);

  const ensureUserProfile = useCallback(async (user: User) => {
    const userPath = `users/${user.uid}`;
    const userEmail = (user.email || '').toLowerCase();

    // Check if an admin pre-registered this email via pending_users
    let matchedInviteId: string | null = null;
    let inviteData: {
      name?: string;
      role?: UserRole;
      nip?: string;
      jabatan?: string;
    } | null = null;

    if (userEmail) {
      try {
        const inviteQuery = query(
          collection(db, 'pending_users'),
          where('email', '==', userEmail),
        );
        const inviteSnap = await getDocs(inviteQuery);
        if (!inviteSnap.empty) {
          const firstInvite = inviteSnap.docs[0];
          matchedInviteId = firstInvite.id;
          inviteData = firstInvite.data() as {
            name?: string;
            role?: UserRole;
            nip?: string;
            jabatan?: string;
          };
        }
      } catch {
        // Ignore if no matching invite or permission check
      }
    }

    let role: UserRole = 'guru';
    let isActive = false;
    let approvalStatus: ApprovalStatus = 'pending';
    if (userEmail === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
      role = 'super_admin';
      isActive = true;
      approvalStatus = 'approved';
    } else if (inviteData?.role) {
      role = inviteData.role;
      isActive = true;
      approvalStatus = 'approved';
    }

    let regMeta: { name?: string; nip?: string; jabatan?: string } | null = null;
    try {
      const regKey = `pending_reg_${user.uid}`;
      const raw = localStorage.getItem(regKey);
      if (raw) {
        regMeta = JSON.parse(raw) as { name?: string; nip?: string; jabatan?: string };
        localStorage.removeItem(regKey);
      }
    } catch {
      // Ignore storage errors
    }

    const displayName = (
      inviteData?.name ||
      regMeta?.name ||
      user.displayName ||
      userEmail.split('@')[0] ||
      'Pengguna Sekolah'
    ).slice(0, 100);

    const batch = writeBatch(db);
    const profilePayload: Record<string, unknown> = {
      uid: user.uid,
      name: displayName.length >= 2 ? displayName : `${displayName} SD`,
      email: userEmail.slice(0, 150),
      role,
      nip: (inviteData?.nip || regMeta?.nip || '').slice(0, 40),
      jabatan: (
        inviteData?.jabatan ||
        regMeta?.jabatan ||
        (role === 'super_admin' ? 'Administrator Sistem' : 'Guru / Karyawan')
      ).slice(0, 80),
      isActive,
      approvalStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (matchedInviteId) {
      profilePayload.inviteId = matchedInviteId;
      batch.delete(doc(db, 'pending_users', matchedInviteId));
    }

    batch.set(doc(db, 'users', user.uid), profilePayload);

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }
  }, []);

  useEffect(() => {
    let unsubProfile: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }

      setFirebaseUser(user);

      if (!user) {
        setProfile(null);
        setNeedsEmailVerification(false);
        setIsProfileMissing(false);
        setLoading(false);
        return;
      }

      if (!user.emailVerified) {
        setProfile(null);
        setNeedsEmailVerification(true);
        setIsProfileMissing(false);
        setLoading(false);
        return;
      }

      setNeedsEmailVerification(false);
      const userDocPath = `users/${user.uid}`;
      let autoProvisioned = false;

      unsubProfile = onSnapshot(
        doc(db, 'users', user.uid),
        async (snap) => {
          if (snap.exists()) {
            setProfile(snap.data() as UserProfile);
            setIsProfileMissing(false);
            setLoading(false);
          } else if (!autoProvisioned) {
            autoProvisioned = true;
            try {
              await ensureUserProfile(user);
            } catch (err) {
              console.error('Gagal membuat profil pengguna:', err);
              setIsProfileMissing(true);
              setLoading(false);
            }
          } else {
            // Document was deleted by Super Admin
            setProfile(null);
            setIsProfileMissing(true);
            setLoading(false);
          }
        },
        (error) => {
          setLoading(false);
          handleFirestoreError(error, OperationType.GET, userDocPath);
        },
      );
    });

    return () => {
      unsubAuth();
      if (unsubProfile) unsubProfile();
    };
  }, [ensureUserProfile, verificationTick]);

  const loginWithEmail = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const registerWithEmail = async (payload: RegisterPayload) => {
    const credential = await createUserWithEmailAndPassword(
      auth,
      payload.email.trim().toLowerCase(),
      payload.password,
    );
    await updateProfile(credential.user, {
      displayName: payload.name.trim(),
    });
    // Store temporary registration metadata locally to enrich profile once email is verified
    try {
      localStorage.setItem(
        `pending_reg_${credential.user.uid}`,
        JSON.stringify({
          name: payload.name.trim(),
          nip: payload.nip.trim(),
          jabatan: payload.jabatan.trim(),
        }),
      );
    } catch {
      // Ignore storage errors
    }
    await sendEmailVerification(credential.user);
  };

  // Enrich freshly verified email-registered users if local metadata exists
  useEffect(() => {
    if (!firebaseUser || !profile || !firebaseUser.emailVerified) return;
    const key = `pending_reg_${firebaseUser.uid}`;
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return;
      const meta = JSON.parse(raw) as { name?: string; nip?: string; jabatan?: string };
      localStorage.removeItem(key);
      if (meta.name || meta.nip || meta.jabatan) {
        const batch = writeBatch(db);
        batch.update(doc(db, 'users', firebaseUser.uid), {
          name: (meta.name || profile.name).slice(0, 100),
          nip: (meta.nip || profile.nip).slice(0, 40),
          jabatan: (meta.jabatan || profile.jabatan).slice(0, 80),
          updatedAt: serverTimestamp(),
        });
        void batch.commit().catch(() => undefined);
      }
    } catch {
      // Ignore
    }
  }, [firebaseUser, profile]);

  const loginWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const logout = async () => {
    await signOut(auth);
  };

  const resendVerificationEmail = async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  };

  const refreshVerificationStatus = async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    const verified = auth.currentUser.emailVerified;
    if (verified) {
      setVerificationTick((t) => t + 1);
    }
    return verified;
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        loading,
        needsEmailVerification,
        isProfileMissing,
        loginWithEmail,
        registerWithEmail,
        loginWithGoogle,
        logout,
        resendVerificationEmail,
        refreshVerificationStatus,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
