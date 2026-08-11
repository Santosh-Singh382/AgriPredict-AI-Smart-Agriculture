export default function TableSkeleton({ rows = 5, columns = 6 }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <tr key={rowIndex} className="border-b border-slate-100 dark:border-slate-800">
          {Array.from({ length: columns }).map((_, colIndex) => (
            <td key={colIndex} className="px-5 py-4">
              <div className="shimmer-bg h-9 animate-shimmer rounded-xl" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}
