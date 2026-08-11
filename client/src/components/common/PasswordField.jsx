import { forwardRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import TextField from './TextField.jsx';

const PasswordField = forwardRef(function PasswordField({ ...props }, ref) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <TextField
      ref={ref}
      type={showPassword ? 'text' : 'password'}
      endAdornment={
        <button
          type="button"
          aria-label={showPassword ? 'Hide password' : 'Show password'}
          onClick={() => setShowPassword((prev) => !prev)}
          className="rounded-lg p-1.5 text-slate-400 transition-colors hover:text-primary-600 dark:hover:text-primary-400"
        >
          {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      }
      {...props}
    />
  );
});

export default PasswordField;
