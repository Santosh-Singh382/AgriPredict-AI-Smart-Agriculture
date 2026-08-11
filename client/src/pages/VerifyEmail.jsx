import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { motion } from 'framer-motion';
import { CheckCircle2, XCircle } from 'lucide-react';
import FullScreenLoader from '../components/common/FullScreenLoader.jsx';
import { authService } from '../services/authService.js';
import { getErrorMessage } from '../utils/helpers.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

const STATUS = {
  IDLE: 'idle',
  VERIFYING: 'verifying',
  SUCCEEDED: 'succeeded',
  FAILED: 'failed',
};

export default function VerifyEmail() {
  useDocumentTitle('Email Verification');
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [status, setStatus] = useState(STATUS.VERIFYING);
  const [error, setError] = useState('');
  const verifiedRef = useRef(false);

  const runVerification = useCallback(async () => {
    if (!token || verifiedRef.current) return;
    verifiedRef.current = true;
    setStatus(STATUS.VERIFYING);
    try {
      await authService.verifyEmail(token);
      setStatus(STATUS.SUCCEEDED);
    } catch (err) {
      const message = getErrorMessage(err);
      setError(message);
      setStatus(STATUS.FAILED);
      toast.error(message);
    }
  }, [token]);

  useEffect(() => {
    runVerification();
  }, [runVerification]);

  if (status === STATUS.VERIFYING) {
    return <FullScreenLoader text="Verifying your email..." />;
  }

  if (!token) {
    return (
      <ResultPage
        icon={<XCircle size={40} />}
        title="Invalid verification link"
        description="This link is missing or malformed. Please check the link from your email."
      />
    );
  }

  if (status === STATUS.SUCCEEDED) {
    return (
      <ResultPage
        icon={<CheckCircle2 size={40} />}
        title="Email verified!"
        description="Your email has been verified successfully. You can now log in to your account."
      />
    );
  }

  if (status === STATUS.FAILED) {
    return (
      <ResultPage
        icon={<XCircle size={40} />}
        title="Verification failed"
        description={error || 'The verification link is invalid or has expired. Please register again.'}
      />
    );
  }

  return null;
}

function ResultPage({ icon, title, description }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 dark:bg-slate-950">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="card w-full max-w-md p-8 text-center"
      >
        <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-primary-50 text-primary-600 dark:bg-primary-950 dark:text-primary-400">
          {icon}
        </span>
        <h1 className="mt-6 font-display text-2xl font-bold text-slate-900 dark:text-white">{title}</h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-slate-500 dark:text-slate-400">
          {description}
        </p>
        <Link to="/login" className="btn-primary mt-8">
          Go to login
        </Link>
      </motion.div>
    </div>
  );
}
