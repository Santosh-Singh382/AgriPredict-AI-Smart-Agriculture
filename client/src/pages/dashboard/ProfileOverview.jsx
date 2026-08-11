import { useRef } from 'react';
import toast from 'react-hot-toast';
import {
  Camera,
  Mail,
  Phone,
  MapPin,
  BadgeCheck,
  Calendar,
  User,
  Globe,
  Sprout,
  Store,
  PencilLine,
  Lock,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.js';
import { useProfile } from '../../hooks/useProfile.js';
import { getInitials, getAssetUrl, formatDate } from '../../utils/helpers.js';
import { ROLES } from '../../constants/roles.js';

function InfoRow({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-600 dark:bg-primary-950 dark:text-primary-400">
        <Icon size={16} />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500">
          {label}
        </p>
        <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{value || '-'}</p>
      </div>
    </div>
  );
}

export default function ProfileOverview() {
  const { user: authUser } = useAuth();
  const { profile, avatarStatus, uploadAvatar } = useProfile();
  const user = profile || authUser;
  const fileInputRef = useRef(null);

  const handleUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be smaller than 5MB.');
      return;
    }
    const formData = new FormData();
    formData.append('profileImage', file);
    try {
      await uploadAvatar(formData).unwrap();
      toast.success('Profile image updated successfully');
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to upload image');
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const avatarUrl = user?.profileImage ? getAssetUrl(user.profileImage) : '';
  const isFarmer = user?.role === ROLES.FARMER;
  const isBuyer = user?.role === ROLES.BUYER;
  const fp = user?.farmerProfile || {};
  const bp = user?.buyerProfile || {};

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-1">
        <div className="card p-6 text-center">
          <div className="relative mx-auto h-28 w-28">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={user?.fullName}
                className="h-28 w-28 rounded-2xl object-cover ring-4 ring-primary-500/30"
              />
            ) : (
              <span className="flex h-28 w-28 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-500 to-secondary-600 font-display text-4xl font-bold text-white ring-4 ring-primary-500/30">
                {getInitials(user?.fullName)}
              </span>
            )}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={avatarStatus === 'loading'}
              className="absolute -bottom-2 -right-2 flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-primary-600 text-white shadow-lg transition-transform hover:scale-110 disabled:opacity-60"
              aria-label="Upload profile photo"
            >
              <Camera size={18} />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleUpload}
            />
          </div>

          <h1 className="mt-5 font-display text-xl font-bold text-slate-900 dark:text-white">
            {user?.fullName}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">{user?.email}</p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <span className="badge bg-primary-50 text-primary-700 ring-1 ring-primary-600/20 dark:bg-primary-950 dark:text-primary-300">
              {user?.role === 'farmer' ? 'Farmer' : user?.role === 'buyer' ? 'Buyer' : 'Admin'}
            </span>
          </div>

          <div className="mt-6 space-y-3 border-t border-slate-100 pt-5 text-left dark:border-slate-800">
            <InfoRow icon={Phone} label="Phone" value={user?.phone} />
            <InfoRow icon={Mail} label="Email" value={user?.email} />
            <InfoRow
              icon={MapPin}
              label="Location"
              value={[user?.village, user?.district, user?.state].filter(Boolean).join(', ')}
            />
            <InfoRow
              icon={Calendar}
              label="Date of birth"
              value={user?.dob ? formatDate(user.dob) : '-'}
            />
            <InfoRow icon={Globe} label="Language" value={user?.language} />
            <InfoRow icon={BadgeCheck} label="Member since" value={formatDate(user?.createdAt)} />
          </div>
        </div>
      </div>

      <div className="space-y-6 lg:col-span-2">
        {isFarmer && (
          <div className="card p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="flex items-center gap-2 font-display text-base font-semibold text-slate-900 dark:text-white">
                  <Sprout className="h-5 w-5 text-primary-500" />
                  Farm Details
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Your land and farming profile summary
                </p>
              </div>
              <Link
                to="/profile/farmer"
                className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-primary-600 hover:bg-primary-50 dark:text-primary-400 dark:hover:bg-primary-950"
              >
                <PencilLine size={14} />
                Edit
              </Link>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <InfoRow icon={MapPin} label="Land area" value={`${fp.landArea || 0} ${fp.landUnit || 'Acres'}`} />
              <InfoRow icon={Sprout} label="Soil type" value={fp.soilType} />
              <InfoRow icon={Globe} label="Irrigation" value={fp.irrigationType} />
              <InfoRow icon={BadgeCheck} label="Experience" value={fp.farmingExperience ? `${fp.farmingExperience} years` : '-'} />
              <InfoRow icon={Sprout} label="Primary crop" value={fp.primaryCrop} />
              <InfoRow icon={Sprout} label="Secondary crop" value={fp.secondaryCrop} />
            </div>
            {(fp.farmLatitude || fp.farmLongitude) && (
              <p className="mt-4 flex items-center gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                <MapPin size={14} className="text-primary-500" />
                Farm location: {fp.farmLatitude}, {fp.farmLongitude}
              </p>
            )}
          </div>
        )}

        {isBuyer && (
          <div className="card p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="flex items-center gap-2 font-display text-base font-semibold text-slate-900 dark:text-white">
                  <Store className="h-5 w-5 text-secondary-500" />
                  Business Details
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Your company and GST information
                </p>
              </div>
              <Link
                to="/profile/buyer"
                className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-primary-600 hover:bg-primary-50 dark:text-primary-400 dark:hover:bg-primary-950"
              >
                <PencilLine size={14} />
                Edit
              </Link>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <InfoRow icon={Store} label="Company" value={bp.companyName} />
              <InfoRow icon={BadgeCheck} label="GST number" value={bp.gstNumber} />
              <InfoRow icon={Globe} label="Business type" value={bp.businessType} />
            </div>
          </div>
        )}

        <div className="card p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-2 font-display text-base font-semibold text-slate-900 dark:text-white">
                <User className="h-5 w-5 text-primary-500" />
                Personal Details
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Contact and location information
              </p>
            </div>
            <Link
              to="/profile/edit"
              className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-primary-600 hover:bg-primary-50 dark:text-primary-400 dark:hover:bg-primary-950"
            >
              <PencilLine size={14} />
              Edit
            </Link>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <InfoRow icon={MapPin} label="Address" value={user?.address} />
            <InfoRow icon={MapPin} label="Village" value={user?.village} />
            <InfoRow icon={MapPin} label="District" value={user?.district} />
            <InfoRow icon={MapPin} label="State" value={user?.state} />
            <InfoRow icon={MapPin} label="Pincode" value={user?.pincode} />
            <InfoRow icon={User} label="Gender" value={user?.gender ? user.gender[0].toUpperCase() + user.gender.slice(1) : '-'} />
          </div>
        </div>

        <Link
          to="/profile/change-password"
          className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition-colors hover:border-primary-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-primary-700"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-600 dark:bg-primary-950 dark:text-primary-400">
            <Lock size={18} />
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">Change Password</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Update your account password regularly for security.
            </p>
          </div>
        </Link>
      </div>
    </div>
  );
}
