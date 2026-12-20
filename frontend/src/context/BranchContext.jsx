import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import { useAuth } from './AuthContext';
import toast from 'react-hot-toast';

const BranchContext = createContext(null);

export function BranchProvider({ children }) {
  const { user, isAuthenticated, updateAccessToken, setUser } = useAuth();
  const [branches, setBranches] = useState([]);
  const [activeBranch, setActiveBranch] = useState(null);
  const [loading, setLoading] = useState(false);

  // Load branches when authenticated
  useEffect(() => {
    if (!isAuthenticated) {
      setBranches([]);
      setActiveBranch(null);
      return;
    }

    const load = async () => {
      setLoading(true);
      try {
        const { data } = await api.get('/branches');
        setBranches(data.data || []);

        // Set active branch from user
        if (user?.activeBranchId) {
          const found = data.data.find(
            (b) => b._id === (user.activeBranchId._id || user.activeBranchId)
          );
          setActiveBranch(found || data.data[0] || null);
        } else if (data.data.length > 0) {
          setActiveBranch(data.data[0]);
        }
      } catch {
        // silent
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [isAuthenticated, user?.activeBranchId]);

  const switchBranch = useCallback(
    async (branchId) => {
      try {
        const { data } = await api.patch('/auth/switch-branch', { branchId });
        setActiveBranch(data.data.activeBranch);
        if (data.data.accessToken) {
          updateAccessToken(data.data.accessToken);
        }
        // Update user in auth context
        setUser((prev) =>
          prev
            ? {
                ...prev,
                activeBranchId: data.data.activeBranch.id || data.data.activeBranch._id,
              }
            : prev
        );
        toast.success(`Switched to ${data.data.activeBranch.name}`);
      } catch (err) {
        toast.error(err.response?.data?.message || 'Failed to switch branch');
      }
    },
    [updateAccessToken, setUser]
  );

  const refreshBranches = useCallback(async () => {
    try {
      const { data } = await api.get('/branches');
      setBranches(data.data || []);
    } catch {
      // silent
    }
  }, []);

  const value = {
    branches,
    activeBranch,
    loading,
    switchBranch,
    refreshBranches,
    setActiveBranch,
  };

  return (
    <BranchContext.Provider value={value}>{children}</BranchContext.Provider>
  );
}

export function useBranch() {
  const ctx = useContext(BranchContext);
  if (!ctx) throw new Error('useBranch must be used within BranchProvider');
  return ctx;
}
