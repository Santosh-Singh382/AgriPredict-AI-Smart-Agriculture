import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Lock } from 'lucide-react';
import PasswordField from '../../components/common/PasswordField.jsx';
import PasswordStrength from '../../components/common/PasswordStrength.jsx';
import Button from '../../components/common/Button.jsx';
import { useProfile } from '../../hooks/useProfile.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .regex(/[a-z]/, 'New password must contain at least one lowercase letter')
      .regex(/[A-Z]/, 'New password must contain at least one uppercase letter')
      .regex(/\d/, 'New password must contain at least one number'),
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: 'New password must be different from your current password',
    path: ['newPassword'],
  });

export default function ChangePassword() {
  useDocumentTitle('Change Password');
  const { changePassword, passwordStatus, error, clearError } = useProfile();
  const { logout } = useAuth();
  const [newPassword, setNewPassword] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  useEffect(() => {
    if (error) {
      toast.error(error);
      clearError();
    }
  }, [error, clearError]);

  const onSubmit = async (values) => {
    const payload = {
      currentPassword: values.currentPassword,
      newPassword: values.newPassword,
    };
    try {
      await changePassword(payload).unwrap();
      toast.success('Password changed successfully. Please log in again.');
      setTimeout(() => logout(), 1200);
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to change password');
    }
  };

  const isLoading = passwordStatus === 'loading';

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="card max-w-2xl space-y-6 p-6 sm:p-8">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
          Change Password
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Choose a strong password you don't use elsewhere.
        </p>
      </div>

      <PasswordField
        label="Current password"
        icon={Lock}
        autoComplete="current-password"
        error={errors.currentPassword?.message}
        {...register('currentPassword')}
      />

      <div>
        <PasswordField
          label="New password"
          icon={Lock}
          autoComplete="new-password"
          error={errors.newPassword?.message}
          {...register('newPassword', {
            onChange: (event) => setNewPassword(event.target.value),
          })}
        />
        <PasswordStrength password={newPassword} />
      </div>

      <PasswordField
        label="Confirm new password"
        icon={Lock}
        autoComplete="new-password"
        error={errors.confirmPassword?.message}
        {...register('confirmPassword')}
      />

      <div className="flex justify-end border-t border-slate-100 pt-5 dark:border-slate-800">
        <Button type="submit" loading={isLoading} size="lg">
          {isLoading ? 'Updating...' : 'Update Password'}
        </Button>
      </div>
    </form>
  );
}
