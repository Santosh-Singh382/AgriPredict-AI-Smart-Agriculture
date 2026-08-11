import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Mail, Lock, User, Phone, MapPin } from 'lucide-react';
import { motion } from 'framer-motion';
import TextField from '../components/common/TextField.jsx';
import PasswordField from '../components/common/PasswordField.jsx';
import PasswordStrength from '../components/common/PasswordStrength.jsx';
import Button from '../components/common/Button.jsx';
import RoleSelector from '../components/auth/RoleSelector.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { PHONE_REGEX } from '../utils/passwordStrength.js';

const registerSchema = z
  .object({
    fullName: z
      .string()
      .min(3, 'Full name must be at least 3 characters')
      .max(80, 'Full name cannot exceed 80 characters'),
    email: z.string().email('Please enter a valid email address'),
    phone: z
      .string()
      .regex(PHONE_REGEX, 'Enter a valid phone number (e.g. +919876543210)'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[a-z]/, 'Include at least one lowercase letter')
      .regex(/[A-Z]/, 'Include at least one uppercase letter')
      .regex(/\d/, 'Include at least one number'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
    role: z.enum(['farmer', 'buyer']),
    state: z.string().max(80, 'State cannot exceed 80 characters').optional().or(z.literal('')),
    district: z.string().max(80, 'District cannot exceed 80 characters').optional().or(z.literal('')),
    village: z.string().max(80, 'Village cannot exceed 80 characters').optional().or(z.literal('')),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export default function Register() {
  useDocumentTitle('Register');
  const { register: registerAccount, status, error, clearError } = useAuth();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    control,
    watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
      role: 'farmer',
      state: '',
      district: '',
      village: '',
    },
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
      toast.success('Account created! Please check your email to verify your account.');
      navigate('/login', { replace: true });
    }
  }, [status, navigate]);

  const onSubmit = (values) => {
    registerAccount({
      fullName: values.fullName,
      email: values.email,
      phone: values.phone,
      password: values.password,
      role: values.role,
      state: values.state,
      district: values.district,
      village: values.village,
    });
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
          Create your account
        </h1>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
          Join AgriPredict AI — it&apos;s free and takes under a minute.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <Controller
          name="role"
          control={control}
          render={({ field }) => (
            <RoleSelector value={field.value} onChange={field.onChange} error={errors.role?.message} />
          )}
        />

        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            label="Full name"
            icon={User}
            error={errors.fullName?.message}
            autoComplete="name"
            {...register('fullName')}
          />
          <TextField
            label="Phone number"
            type="tel"
            icon={Phone}
            error={errors.phone?.message}
            autoComplete="tel"
            placeholder="+919876543210"
            {...register('phone')}
          />
        </div>

        <TextField
          label="Email address"
          type="email"
          icon={Mail}
          error={errors.email?.message}
          autoComplete="email"
          {...register('email')}
        />

        <div>
          <PasswordField
            label="Password"
            icon={Lock}
            error={errors.password?.message}
            autoComplete="new-password"
            {...register('password')}
          />
          <PasswordStrength password={password || ''} />
        </div>

        <PasswordField
          label="Confirm password"
          icon={Lock}
          error={errors.confirmPassword?.message}
          autoComplete="new-password"
          {...register('confirmPassword')}
        />

        <details className="group rounded-xl border border-slate-200 p-4 dark:border-slate-700">
          <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-300">
            <MapPin size={16} className="text-primary-600 dark:text-primary-400" />
            Add farm location (optional)
            <span className="ml-auto text-xs text-slate-400 transition-transform group-open:rotate-180">
              ▼
            </span>
          </summary>
          <div className="mt-4 grid gap-5 sm:grid-cols-3">
            <TextField label="State" error={errors.state?.message} {...register('state')} />
            <TextField label="District" error={errors.district?.message} {...register('district')} />
            <TextField label="Village" error={errors.village?.message} {...register('village')} />
          </div>
        </details>

        <Button type="submit" fullWidth loading={isLoading} size="lg">
          {isLoading ? 'Creating account...' : 'Create Account'}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-primary-600 hover:underline dark:text-primary-400">
          Log in
        </Link>
      </p>
    </motion.div>
  );
}
