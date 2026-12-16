const PALETTE = [
  'bg-violet-600',
  'bg-indigo-600',
  'bg-sky-600',
  'bg-emerald-600',
  'bg-amber-600',
  'bg-rose-600',
  'bg-cyan-600',
];

function colorFor(name = '') {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return PALETTE[Math.abs(hash) % PALETTE.length];
}

export function Avatar({ user, size = 'sm', className = '' }) {
  const sizes = {
    xs: 'h-5 w-5 text-[10px]',
    sm: 'h-6 w-6 text-[11px]',
    md: 'h-8 w-8 text-xs',
    lg: 'h-10 w-10 text-sm',
  };

  const sz = sizes[size] || sizes.sm;
  const name = user?.name || user?.username || '?';
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  if (user?.profile_picture) {
    return (
      <img
        src={`/storage/${user.profile_picture}`}
        alt={name}
        title={name}
        className={`${sz} rounded-full object-cover ring-2 ring-white dark:ring-[#111827] ${className}`}
      />
    );
  }

  return (
    <span
      title={name}
      className={`${sz} ${colorFor(name)} inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-2 ring-white dark:ring-[#111827] ${className}`}
    >
      {initials}
    </span>
  );
}

export function AvatarGroup({ users = [], max = 3, size = 'sm' }) {
  const list = Array.isArray(users) ? users : [];
  if (list.length === 0) {
    return <span className="text-xs text-gray-400">Unassigned</span>;
  }

  return (
    <div className="flex items-center -space-x-1.5">
      {list.slice(0, max).map((u) => (
        <Avatar key={u.id} user={u} size={size} />
      ))}
      {list.length > max && (
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-gray-100 text-[10px] font-semibold text-gray-600 ring-2 ring-white dark:bg-gray-800 dark:text-gray-300 dark:ring-[#111827]">
          +{list.length - max}
        </span>
      )}
    </div>
  );
}
