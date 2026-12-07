import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { api } from '@/api';
import type { CommentSort, CommentTarget } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { useApi } from './useApi';
import { Card } from './Layout';
import SortSelect from './SortSelect';
import CommentItem from './CommentItem';
import CommentForm from './CommentForm';
import { COMMENT_SORTS } from '@/lib/constants';

export default function CommentSection({ target }: { target: CommentTarget }) {
  const { user } = useAuth();
  const location = useLocation();
  const [sort, setSort] = useState<CommentSort>('newest');

  const { data, error, reload } = useApi(() => api.getComments(target, sort), [target.targetType, target.targetId, sort, user?.id]);

  async function post(text: string) {
    await api.postComment(target, text);
    setSort('newest');
    reload();
  }

  async function reply(parentId: string, text: string) {
    await api.postComment(target, text, parentId);
    reload();
  }
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <h2 className="text-lg font-bold">Comments{data ? ` (${data.count})` : ''}</h2>
        <SortSelect options={COMMENT_SORTS} value={sort} onChange={v => setSort(v as CommentSort)} />
      </div>

      {user ? (
        <CommentForm onSubmit={post} />
      ) : (
        <p className="text-sm text-gray-600 mb-3">
          <Link to="/login" state={{ from: location.pathname }} className="text-wolfie font-semibold hover:underline">Log in</Link> to comment.
        </p>
      )}

      {error && <p className="text-loss">{error.message}</p>}
      {data && data.comments.length === 0 && <p className="text-gray-500 py-2">No comments yet.</p>}
      {data && data.comments.map(c => <CommentItem key={c.id} comment={c} onReply={reply} onChange={reload} />)}

    </Card>
  );
}