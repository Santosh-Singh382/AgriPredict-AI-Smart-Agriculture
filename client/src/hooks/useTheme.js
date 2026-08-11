import { useCallback, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { toggleTheme, setTheme, selectTheme } from '../redux/slices/themeSlice.js';

export function useTheme() {
  const dispatch = useDispatch();
  const { mode } = useSelector(selectTheme);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', mode === 'dark');
  }, [mode]);

  const toggle = useCallback(() => dispatch(toggleTheme()), [dispatch]);
  const setMode = useCallback((next) => dispatch(setTheme(next)), [dispatch]);

  return { mode, toggle, setMode, isDark: mode === 'dark' };
}
