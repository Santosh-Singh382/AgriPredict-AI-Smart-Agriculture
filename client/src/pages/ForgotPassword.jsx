import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Mail, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { motion } from 'framer-motion';
import TextField from '../components/common/TextField.jsx';
import Button from '../components/common/Button.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useState } from 'react';

const forgotSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
});

export default function ForgotPassword() {
  useDocumentTitle('Forgot Password');
  const { forgotPassword, status, error, clearError } = useAuth();
  const [sent, setSent] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  });

  useEffect(() => {
    if (error) {
      toast.error(error);
      clearError();
    }
  }, [error, clearError]);

  useEffect(() => {
    if (status === 'succeeded') {
      setSent(true);
    }
  }, [status]);

  const onSubmit = (values) => {
    forgotPassword(values.email);
  };

  const isLoading = status === 'loading';

  if (sent) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="text-center"
      >
        <motion.span
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 18 }}
          className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary-50 text-primary-600 dark:bg-primary-950 dark:text-primary-400"
        >
          <CheckCircle2 size={32} />
        </motion.span>
        <h1 className="mt-6 font-display text-2xl font-bold text-slate-900 dark:text-white">
          Check your inbox
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-slate-500 dark:text-slate-400">
          If an account exists for that email, we&apos;ve sent a password reset link. The link is
          valid for 30 minutes.
        </p>
        <Link to="/login" className="btn-primary mt-8">
          <ArrowLeft size={17} />
          Back to login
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
          Forgot your password?
        </h1>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
          Enter your registered email and we&apos;ll send you a reset link.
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
        <Button type="submit" fullWidth loading={isLoading} size="lg">
          {isLoading ? 'Sending link...' : 'Send Reset Link'}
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
