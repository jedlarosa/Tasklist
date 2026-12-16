export default function StatusPill({ status, size = 'sm' }) {
  const color = status?.color || '#64748b';
  const name = status?.name || 'No Status';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md font-semibold uppercase tracking-wider ${
        size === 'xs' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]'
      }`}
      style={{
        backgroundColor: `${color}18`,
        color,
        border: `1px solid ${color}35`,
      }}
    >
      <span className="h-2 w-2 rounded-[2px]" style={{ backgroundColor: color }} />
      {name}
    </span>
  );
}
