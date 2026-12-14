'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface OrgState {
  orgId: string | null;
  orgName: string | null;
  setOrg: (id: string, name: string) => void;
  clearOrg: () => void;
}

export const useOrgStore = create<OrgState>()(
  persist(
    (set) => ({
      orgId: null,
      orgName: null,
      setOrg: (id, name) => set({ orgId: id, orgName: name }),
      clearOrg: () => set({ orgId: null, orgName: null }),
    }),
    { name: 'vero-org-storage' }
  )
);
