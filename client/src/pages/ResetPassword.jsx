import { useEffect } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Lock, ArrowLeft, CheckCircle2, AlertTriangle } from 'lucide-react';
import { motion } from 'framer-motion';
import PasswordField from '../components/common/PasswordField.jsx';
import PasswordStrength from '../components/common/PasswordStrength.jsx';
import Button from '../components/common/Button.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

const resetSchema = z
  .object({
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[a-z]/, 'Include at least one lowercase letter')
      .regex(/[A-Z]/, 'Include at least one uppercase letter')
      .regex(/\d/, 'Include at least one number'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export default function ResetPassword() {
  useDocumentTitle('Reset Password');
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const navigate = useNavigate();
  const { resetPassword, status, error, clearError } = useAuth();

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  const password = watch('password');

  useEffect(() => {
    if (error) {
      toast.error(error);
      clearError();
    }
  }, [error, clearError]);

  useEffect(() => {
    if (status === 'succeeded') {
      toast.success('Password reset successfully. Please log in.');
      navigate('/login', { replace: true });
    }
  }, [status, navigate]);

  const onSubmit = (values) => {
    if (!token) {
      toast.error('Invalid or missing reset token.');
      return;
    }
    resetPassword({ token, password: values.password });
  };

  const isLoading = status === 'loading';

  if (!token) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="text-center"
      >
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-red-600 dark:bg-red-950 dark:text-red-400">
          <AlertTriangle size={30} />
        </span>
        <h1 className="mt-6 font-display text-2xl font-bold text-slate-900 dark:text-white">
          Invalid reset link
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-sm text-slate-500 dark:text-slate-400">
          This reset link is missing or malformed. Please request a new password reset link.
        </p>
        <Link to="/forgot-password" className="btn-primary mt-8">
          Request new link
        </Link>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <div className="mb-8">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Set a new password
        </h1>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
          Choose a strong password you haven&apos;t used before.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <div>
          <PasswordField
            label="New password"
            icon={Lock}
            error={errors.password?.message}
            autoComplete="new-password"
            {...register('password')}
          />
          <PasswordStrength password={password || ''} />
        </div>
        <PasswordField
          label="Confirm new password"
          icon={Lock}
          error={errors.confirmPassword?.message}
          autoComplete="new-password"
          {...register('confirmPassword')}
        />
        <Button type="submit" fullWidth loading={isLoading} size="lg">
          {isLoading ? 'Resetting...' : 'Reset Password'}
        </Button>
      </form>

      <Link
        to="/login"
        className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-primary-600 hover:underline dark:text-primary-400"
      >
        <ArrowLeft size={16} />
        Back to login
      </Link>
    </motion.div>
  );
}
