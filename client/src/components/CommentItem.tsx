import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '@/api';
import type { CommentDTO } from '@/types';
import { useAuth } from '@/context/AuthContext';
import Avatar from './Avatar';
import CommentForm from './CommentForm';
import ConfirmModal from './ConfirmModal';
import { shortDate } from '@/lib/DateUtil';

interface Props {
  comment: CommentDTO;
  isReply?: boolean;
  onReply(parentId: string, text: string): Promise<void>;
  onChange(): void;
}

const link = 'font-semibold hover:underline disabled:opacity-40';


export default function CommentItem({ comment, isReply = false, onReply, onChange }: Props) {
  const { user } = useAuth();
  const mine = user?.id === comment.author.id;

  const [editing, setEditing] = useState(false);
  const [replying, setReplying] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  async function like() {
    setBusy(true);
    try { await api.toggleCommentLike(comment.id); onChange(); }
    finally { setBusy(false); }
  }

  async function saveEdit(text: string) {
    await api.editComment(comment.id, text);
    setEditing(false);
    onChange();
  }

  async function reply(text: string) {
    await onReply(comment.id, text);
    setReplying(false);
  }

  async function remove() {
    await api.deleteComment(comment.id);
    setConfirmDelete(false);
    onChange();
  }

  return (
    <div className={isReply ? 'pl-4 ml-3 border-l-2 border-gray-200 mt-3' : 'py-4 border-b border-gray-100 last:border-0'}>
      <div className="flex items-center gap-2 text-sm">
        <Avatar username={comment.author.username} avatarUrl={comment.author.avatarUrl} size={24} />
        <Link to={`/investors/${comment.author.id}`} className="font-semibold hover:underline">{comment.author.username}</Link>
        <span className="text-gray-500">{shortDate(comment.createdAt)}{comment.edited && ' (edited)'}</span>
      </div>

      {editing ? (
        <div className="mt-2">
          <CommentForm initial={comment.text} submitLabel="Save" onSubmit={saveEdit} onCancel={() => setEditing(false)} />
        </div>
      ) : (
        <p className="mt-1 whitespace-pre-wrap break-words">{comment.text}</p>
      )}

      <div className="flex flex-wrap items-center gap-3 mt-1 text-sm text-gray-600">
        {user ? (
          <button onClick={like} disabled={busy} aria-pressed={comment.likedByMe}
            className={`${link} ${comment.likedByMe ? 'text-wolfie' : ''}`}>
            {comment.likedByMe ? '♥' : '♡'} Like ({comment.likeCount})
          </button>
        ) : (
          <span>{comment.likeCount} likes</span>
        )}
        {user && !isReply && <button onClick={() => setReplying(r => !r)} className={link}>Reply</button>}
        {mine && !editing && <button onClick={() => setEditing(true)} className={link}>Edit</button>}
        {mine && <button onClick={() => setConfirmDelete(true)} className={`${link} text-loss`}>Delete</button>}
      </div>

      {replying && (
        <div className="mt-2 ml-3">
          <CommentForm submitLabel="Reply" placeholder="Write a reply…" onSubmit={reply} onCancel={() => setReplying(false)} />
        </div>
      )}

      {comment.replies.map(r => (
        <CommentItem key={r.id} comment={r} isReply onReply={onReply} onChange={onChange} />
      ))}

      {confirmDelete && (
        <ConfirmModal title="Delete Comment?" confirmLabel="Delete"
          message={comment.replies.length > 0
            ? <>Delete this comment? Its {comment.replies.length} {comment.replies.length === 1 ? 'reply' : 'replies'} will be deleted too. This cannot be undone.</>
            : <>Delete this comment? This cannot be undone.</>}
          onConfirm={remove} onCancel={() => setConfirmDelete(false)} />
      )}
    </div>
  );
}