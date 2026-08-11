import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  Search,
  Users,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Trash2,
  Power,
  RotateCcw,
  BadgeCheck,
  X,
  ChevronLeft,
  ChevronRight,
  Ban,
} from 'lucide-react';
import {
  fetchUsers,
  fetchUserStats,
  updateUser,
  updateUserStatus,
  deleteUser,
  clearUsersError,
  clearUsersMessage,
  selectUsers,
} from '../../redux/slices/usersSlice.js';
import { getInitials, getAssetUrl, getRoleLabel, formatDate } from '../../utils/helpers.js';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import Button from '../../components/common/Button.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { useAuth } from '../../hooks/useAuth.js';

const ROLE_STYLES = {
  farmer: 'bg-primary-50 text-primary-700 ring-primary-600/20 dark:bg-primary-950 dark:text-primary-300',
  buyer: 'bg-secondary-50 text-secondary-700 ring-secondary-600/20 dark:bg-secondary-950 dark:text-secondary-300',
  admin: 'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-950 dark:text-amber-300',
};

const ROLE_FILTERS = [
  { value: '', label: 'All roles' },
  { value: 'farmer', label: 'Farmers' },
  { value: 'buyer', label: 'Buyers' },
  { value: 'admin', label: 'Admins' },
];

const STATUS_FILTERS = [
  { value: '', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'verified', label: 'Verified' },
  { value: 'unverified', label: 'Unverified' },
];

function ConfirmDialog({ open, title, description, confirmLabel, tone = 'danger', loading, onConfirm, onCancel }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onClick={onCancel}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-card-lg dark:bg-slate-900"
          >
            <div className="flex items-start gap-4">
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                  tone === 'danger'
                    ? 'bg-red-50 text-red-600 dark:bg-red-950 dark:text-red-400'
                    : 'bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400'
                }`}
              >
                {tone === 'danger' ? <Trash2 size={20} /> : <Ban size={20} />}
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  {title}
                </h3>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{description}</p>
              </div>
              <button
                type="button"
                onClick={onCancel}
                aria-label="Close"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-300"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <Button variant="outline" onClick={onCancel} disabled={loading}>
                Cancel
              </Button>
              <Button
                variant={tone === 'danger' ? 'danger' : 'secondary'}
                onClick={onConfirm}
                loading={loading}
              >
                {confirmLabel}
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default function AdminUsers() {
  useDocumentTitle('Manage Users');
  const dispatch = useDispatch();
  const { user: currentUser } = useAuth();
  const { users, stats, pagination, status, actionStatus, error, actionError, lastMessage } =
    useSelector(selectUsers);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pendingAction, setPendingAction] = useState(null);
  const prevActionStatus = useRef(actionStatus);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    dispatch(fetchUsers({ search: debouncedSearch, role: roleFilter, status: statusFilter, page, limit: 10 }));
    dispatch(fetchUserStats());
  }, [dispatch, debouncedSearch, roleFilter, statusFilter, page]);

  useEffect(() => {
    if (error) {
      toast.error(error);
      dispatch(clearUsersError());
    }
  }, [error, dispatch]);

  useEffect(() => {
    if (actionError) {
      toast.error(actionError);
      dispatch(clearUsersError());
    }
  }, [actionError, dispatch]);

  useEffect(() => {
    if (prevActionStatus.current === 'loading' && actionStatus === 'succeeded') {
      if (lastMessage) toast.success(lastMessage);
      dispatch(clearUsersMessage());
      setPendingAction(null);
      dispatch(fetchUserStats());
    }
    prevActionStatus.current = actionStatus;
  }, [actionStatus, lastMessage, dispatch]);

  const isLoading = status === 'loading' && users.length === 0;
  const actionInFlight = actionStatus === 'loading';

  const counts = [
    { icon: Users, label: 'Total Users', value: stats.total, color: 'text-primary-600 bg-primary-50 dark:bg-primary-950 dark:text-primary-400' },
    { icon: ShieldCheck, label: 'Farmers', value: stats.farmers, color: 'text-secondary-600 bg-secondary-50 dark:bg-secondary-950 dark:text-secondary-400' },
    { icon: UserCheck, label: 'Buyers', value: stats.buyers, color: 'text-amber-600 bg-amber-50 dark:bg-amber-950 dark:text-amber-400' },
    { icon: UserPlus, label: 'New (30d)', value: stats.newUsers, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950 dark:text-emerald-400' },
    { icon: BadgeCheck, label: 'Verified', value: stats.verified, color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950 dark:text-indigo-400' },
  ];

  const requestToggleStatus = (target) => {
    if (target.id === currentUser?.id) {
      toast.error('You cannot deactivate your own account.');
      return;
    }
    setPendingAction({ type: 'status', user: target });
  };

  const requestVerify = (target) => {
    dispatch(updateUserStatus({ id: target.id, data: { isVerified: !target.isVerified } }));
  };

  const requestRoleChange = (target, role) => {
    if (target.role === role) return;
    if (target.id === currentUser?.id && role !== 'admin') {
      toast.error('You cannot remove your own admin privileges.');
      return;
    }
    dispatch(updateUser({ id: target.id, data: { role } }));
  };

  const requestDelete = (target) => {
    if (target.id === currentUser?.id) {
      toast.error('You cannot delete your own account.');
      return;
    }
    setPendingAction({ type: 'delete', user: target });
  };

  const confirmAction = () => {
    if (!pendingAction) return;
    if (pendingAction.type === 'status') {
      dispatch(updateUserStatus({ id: pendingAction.user.id, data: { isActive: !pendingAction.user.isActive } }));
    } else if (pendingAction.type === 'delete') {
      dispatch(deleteUser(pendingAction.user.id));
    }
  };

  const dialogTitle =
    pendingAction?.type === 'delete'
      ? 'Delete user'
      : pendingAction?.user?.isActive
        ? 'Deactivate account'
        : 'Reactivate account';

  const dialogDescription =
    pendingAction?.type === 'delete'
      ? `This will permanently remove ${pendingAction?.user?.fullName}. This action cannot be undone.`
      : pendingAction?.user?.isActive
        ? `${pendingAction?.user?.fullName} will no longer be able to log in.`
        : `${pendingAction?.user?.fullName} will be able to log in again.`;

  const dialogConfirmLabel =
    pendingAction?.type === 'delete'
      ? 'Delete User'
      : pendingAction?.user?.isActive
        ? 'Deactivate'
        : 'Reactivate';

  const pages = pagination?.pages || 1;
  const total = pagination?.total || 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Manage Users
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Search, filter, verify and manage all registered accounts.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {counts.map(({ icon: Icon, label, value, color }) => (
          <div key={label} className="stat-card">
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${color}`}>
              <Icon size={18} />
            </span>
            <div>
              <p className="font-display text-xl font-bold text-slate-900 dark:text-white">{value}</p>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center dark:border-slate-800">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name, email or phone..."
              aria-label="Search users"
              className="input-base h-10 pl-10 py-2"
            />
          </div>
          <div className="flex gap-3">
            <select
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value)}
              aria-label="Filter by role"
              className="input-base h-10 w-auto py-2"
            >
              {ROLE_FILTERS.map((filter) => (
                <option key={filter.value} value={filter.value}>
                  {filter.label}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label="Filter by status"
              className="input-base h-10 w-auto py-2"
            >
              {STATUS_FILTERS.map((filter) => (
                <option key={filter.value} value={filter.value}>
                  {filter.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400 dark:border-slate-800 dark:text-slate-500">
                <th className="px-5 py-3.5 font-semibold">User</th>
                <th className="px-5 py-3.5 font-semibold">Role</th>
                <th className="px-5 py-3.5 font-semibold">Status</th>
                <th className="px-5 py-3.5 font-semibold">Location</th>
                <th className="px-5 py-3.5 font-semibold">Joined</th>
                <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, index) => (
                  <tr key={index} className="border-b border-slate-100 dark:border-slate-800">
                    <td colSpan={6} className="px-5 py-4">
                      <div className="shimmer-bg h-10 animate-shimmer rounded-xl" />
                    </td>
                  </tr>
                ))
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <Search className="h-10 w-10 text-slate-300 dark:text-slate-600" />
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        No users found matching your filters.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                users.map((user) => {
                  const isSelf = user.id === currentUser?.id;
                  return (
                    <tr
                      key={user.id}
                      className="border-b border-slate-50 transition-colors last:border-0 hover:bg-slate-50/70 dark:border-slate-800/60 dark:hover:bg-slate-800/30"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          {user.profileImage ? (
                            <img
                              src={getAssetUrl(user.profileImage)}
                              alt={user.fullName}
                              className="h-9 w-9 rounded-full object-cover"
                            />
                          ) : (
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary-500 to-secondary-600 text-xs font-bold text-white">
                              {getInitials(user.fullName)}
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-slate-900 dark:text-white">
                              {user.fullName}
                              {isSelf && (
                                <span className="ml-2 text-[10px] font-bold uppercase text-primary-500">
                                  You
                                </span>
                              )}
                            </p>
                            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                              {user.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <select
                          value={user.role}
                          onChange={(event) => requestRoleChange(user, event.target.value)}
                          disabled={actionInFlight}
                          aria-label={`Change role for ${user.fullName}`}
                          className="input-base h-8 w-auto py-0.5 text-xs"
                        >
                          <option value="farmer">Farmer</option>
                          <option value="buyer">Buyer</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusBadge verified={user.isVerified} active={user.isActive} />
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                        {[user.village, user.district, user.state].filter(Boolean).join(', ') || '-'}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                        {formatDate(user.createdAt)}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => requestVerify(user)}
                            disabled={actionInFlight}
                            title={user.isVerified ? 'Mark unverified' : 'Verify user'}
                            className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                              user.isVerified
                                ? 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-400'
                                : 'bg-slate-100 text-slate-500 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700'
                            }`}
                          >
                            <BadgeCheck size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => requestToggleStatus(user)}
                            disabled={actionInFlight}
                            title={user.isActive ? 'Deactivate account' : 'Reactivate account'}
                            className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                              user.isActive
                                ? 'bg-amber-50 text-amber-600 hover:bg-amber-100 dark:bg-amber-950 dark:text-amber-400'
                                : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-400'
                            }`}
                          >
                            {user.isActive ? <Power size={15} /> : <RotateCcw size={15} />}
                          </button>
                          <button
                            type="button"
                            onClick={() => requestDelete(user)}
                            disabled={actionInFlight}
                            title="Delete user"
                            className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-red-600 transition-colors hover:bg-red-100 dark:bg-red-950 dark:text-red-400"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {!isLoading && users.length > 0 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-5 py-4 text-xs text-slate-500 sm:flex-row dark:border-slate-800 dark:text-slate-400">
            <p>
              Showing{' '}
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {(page - 1) * 10 + 1}-{Math.min(page * 10, total)}
              </span>{' '}
              of <span className="font-semibold text-slate-700 dark:text-slate-200">{total}</span> users
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
                disabled={page <= 1 || actionInFlight}
                aria-label="Previous page"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <ChevronLeft size={15} />
              </button>
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {page} / {pages}
              </span>
              <button
                type="button"
                onClick={() => setPage((prev) => Math.min(prev + 1, pages))}
                disabled={page >= pages || actionInFlight}
                aria-label="Next page"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pendingAction)}
        title={dialogTitle}
        description={dialogDescription}
        confirmLabel={dialogConfirmLabel}
        tone={pendingAction?.type === 'delete' ? 'danger' : 'secondary'}
        loading={actionInFlight}
        onConfirm={confirmAction}
        onCancel={() => !actionInFlight && setPendingAction(null)}
      />
    </div>
  );
}
