import { createContext, useContext } from 'react';
import type { Session, User } from '@supabase/supabase-js';

export type UserRole = 'admin' | 'company' | 'sst' | 'pending' | 'partner' | 'affiliate' | 'sales' | null;

export interface Profile {
  id: string;
  full_name: string | null;
  company_id: string | null;
  sst_manager_id: string | null;
  must_change_password: boolean | null;
  password_reset_reason: string | null;
}

export interface UserCompany {
  id: string;
  name: string;
  cnpj: string | null;
  logo_url: string | null;
}

export type PaymentStatus = 'ok' | 'overdue_warning' | 'overdue_critical' | 'blocked';

export interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  role: UserRole;
  availableRoles: UserRole[];
  switchRole: (newRole: UserRole) => void;
  isLoading: boolean;
  isTrialExpired: boolean;
  trialEndsAt: string | null;
  paymentStatus: PaymentStatus;
  daysOverdue: number;
  companies: UserCompany[];
  activeCompanyId: string | null;
  switchCompany: (companyId: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshRole: () => Promise<void>;
  refreshTrialStatus: () => Promise<void>;
}

// Keep the context and hook in a stable module so Vite HMR cannot split
// RealAuthProvider and its consumers across different context instances.
export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useRealAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useRealAuth must be used within a RealAuthProvider');
  }
  return context;
};
