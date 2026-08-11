import { useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Mail, Lock, Info } from 'lucide-react';
import { motion } from 'framer-motion';
import TextField from '../components/common/TextField.jsx';
import PasswordField from '../components/common/PasswordField.jsx';
import Button from '../components/common/Button.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { ROLE_LABELS } from '../constants/roles.js';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional(),
});

export default function Login() {
  useDocumentTitle('Login');
  const { login, status, error, clearError } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const from = location.state?.from || '/dashboard';

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '', rememberMe: false },
  });

  const rememberMe = watch('rememberMe');

  useEffect(() => {
    if (error) {
      toast.error(error);
      clearError();
    }
  }, [error, clearError]);

  useEffect(() => {
    if (status === 'succeeded') {
      toast.success('Logged in successfully');
      navigate(from, { replace: true });
    }
  }, [status, navigate, from]);

  const onSubmit = (values) => {
    login({ email: values.email, password: values.password, rememberMe: Boolean(rememberMe) });
  };

  const isLoading = status === 'loading';

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <div className="mb-8">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Welcome back
        </h1>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
          Log in to your account to continue.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <TextField
          label="Email address"
          type="email"
          icon={Mail}
          error={errors.email?.message}
          autoComplete="email"
          {...register('email')}
        />
        <PasswordField
          label="Password"
          icon={Lock}
          error={errors.password?.message}
          autoComplete="current-password"
          {...register('password')}
        />

        <div className="flex items-center justify-between">
          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
              {...register('rememberMe')}
            />
            Remember me
          </label>
          <Link
            to="/forgot-password"
            className="text-sm font-semibold text-primary-600 hover:underline dark:text-primary-400"
          >
            Forgot password?
          </Link>
        </div>

        <Button type="submit" fullWidth loading={isLoading} size="lg">
          {isLoading ? 'Logging in...' : 'Log In'}
        </Button>
      </form>

      <div className="mt-6 rounded-xl border border-primary-200 bg-primary-50 p-4 dark:border-primary-900 dark:bg-primary-950/50">
        <p className="flex items-center gap-2 text-xs font-semibold text-primary-700 dark:text-primary-300">
          <Info size={14} />
          Demo credentials
        </p>
        <p className="mt-1.5 text-xs text-primary-800/80 dark:text-primary-200/70">
          Admin: admin@agripredict.ai / Admin@123456 (run <code>npm run seed:admin</code> first).
          Register a new {ROLE_LABELS.farmer} or {ROLE_LABELS.buyer} account to explore the farmer
          flow.
        </p>
      </div>

      <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
        Don&apos;t have an account?{' '}
        <Link to="/register" className="font-semibold text-primary-600 hover:underline dark:text-primary-400">
          Create one free
        </Link>
      </p>
    </motion.div>
  );
}
