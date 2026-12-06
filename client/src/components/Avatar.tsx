interface Props {
  username: string | null; 
  avatarUrl: string | null;
  size?: number;
}

export function initials(name: string): string {
  return name.trim().split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
}

export default function Avatar({ username, avatarUrl, size = 36 }: Props) {
  const style = { width: size, height: size, fontSize: size * 0.38 };
  if (avatarUrl) {
    return <img src={avatarUrl} alt={username ?? 'avatar'} style={style} className="rounded-full object-cover border-2 border-white/80" />;
  }
  return (
    <span style={style} className="inline-flex items-center justify-center rounded-full bg-gray-700 text-white font-bold border-2 border-white/80 select-none">
      {username ? initials(username) : '?'}
    </span>
  );
}
