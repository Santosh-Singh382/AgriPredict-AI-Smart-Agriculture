import { useState } from 'react';
import { Search, SearchX } from 'lucide-react';
import { cn } from '../../utils/helpers.js';

export default function SearchBox({ className, placeholder = 'Search...' }) {
  const [query, setQuery] = useState('');

  return (
    <div className={cn('relative', className)}>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="input-base h-10 rounded-xl py-2 pl-10 pr-4 text-sm"
      />
      {query && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => setQuery('')}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-red-500"
        >
          <SearchX size={16} />
        </button>
      )}
    </div>
  );
}
