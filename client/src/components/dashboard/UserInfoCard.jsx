import { Mail, Phone, MapPin, BadgeCheck } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';
import StatusBadge from '../ui/StatusBadge.jsx';
import { getRoleLabel, formatDate, getAssetUrl } from '../../utils/helpers.js';

function InfoRow({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-600 dark:bg-primary-950 dark:text-primary-400">
        <Icon size={17} />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500">
          {label}
        </p>
        <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">{value || '-'}</p>
      </div>
    </div>
  );
}

export default function UserInfoCard() {
  const { user } = useAuth();
  const avatarUrl = user ? getAssetUrl(user.profileImage) : '';

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Your Information
        </h2>
        <BadgeCheck className="h-5 w-5 text-primary-500" />
      </div>

      <div className="mt-5 flex items-center gap-4">
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={user?.fullName}
            className="h-14 w-14 rounded-2xl object-cover ring-2 ring-primary-500/30"
          />
        ) : (
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-500 to-secondary-600 font-display text-lg font-bold text-white">
            {(user?.fullName || 'U').charAt(0).toUpperCase()}
          </span>
        )}
        <div>
          <p className="font-display text-base font-semibold text-slate-900 dark:text-white">
            {user?.fullName}
          </p>
          <p className="text-xs font-medium uppercase tracking-wide text-primary-600 dark:text-primary-400">
            {getRoleLabel(user?.role)}
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <InfoRow icon={Mail} label="Email" value={user?.email} />
        <InfoRow icon={Phone} label="Phone" value={user?.phone} />
        <InfoRow icon={MapPin} label="Location" value={[user?.village, user?.district, user?.state].filter(Boolean).join(', ')} />
        <InfoRow icon={BadgeCheck} label="Member Since" value={formatDate(user?.createdAt)} />
      </div>

      <div className="mt-6 flex items-center gap-2 border-t border-slate-100 pt-5 dark:border-slate-800">
        <StatusBadge verified={user?.isVerified} active={user?.isActive} />
      </div>
    </div>
  );
}
