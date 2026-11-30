// Choose an avatar image (Create Account and Edit Account). Shows a preview and the error
// right away if the file is the wrong type or over 1 MB.
import { useEffect, useState } from 'react';
import Avatar from './Avatar';

interface Props {
  username: string;
  currentUrl: string | null;
  file: File | null;
  error?: string | null;
  onChange(file: File | null): void;
}

export default function AvatarPicker({ username, currentUrl, file, error, onChange }: Props) {
  const [preview, setPreview] = useState<string | null>(null);

  // make a temporary URL for the chosen file, and free it when it changes
  useEffect(() => {
    if (!file) { setPreview(null); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <div className="mb-4">
      <span className="block text-sm font-semibold mb-1">Avatar (optional)</span>
      <div className="flex items-center gap-4">
        <Avatar username={username || '?'} avatarUrl={error ? currentUrl : preview ?? currentUrl} size={64} />
        <input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Avatar image"
          onChange={e => onChange(e.target.files?.[0] ?? null)} className="text-sm" />
      </div>
      {error && <p className="text-loss text-sm mt-1">{error}</p>}
      <p className="text-xs text-gray-500 mt-1">PNG, JPEG or WebP, under 1 MB.</p>
    </div>
  );
}