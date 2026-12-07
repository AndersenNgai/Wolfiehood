import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { api, ApiError } from '@/api';
import type { ListDTO } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { useApi } from '@/components/useApi';
import { Card } from '@/components/Layout';
import Avatar from '@/components/Avatar';
import Change from '@/components/Change';
import ConfirmModal from '@/components/ConfirmModal';
import EditListModal from '@/components/EditListModal';
import CommentSection from '@/components/CommentSection';
import NotFoundScreen from './NotFoundScreen';
import { money } from '@/lib/format';
import { dateTime, shortDate } from '@/lib/DateUtil';
import { RATINGS } from '@/lib/constants';

const ratingLabel = (r: string) => RATINGS.find(x => x.value === r)?.label ?? r;
const btn = 'px-3 py-1.5 rounded border border-gray-300 bg-white font-semibold text-sm hover:bg-gray-50 disabled:opacity-40';

export default function ListScreen() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const openEdit = (location.state as { edit?: boolean } | null)?.edit === true;

  const { data: list, setData, error, loading } = useApi(() => api.getList(id), [id, user?.id]);

  const [editing, setEditing] = useState(openEdit);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    setEditing(openEdit);
    setDeleting(false);
    setBusy(false);
    setActionError(null);
  }, [location.key]);

  if (error instanceof ApiError && error.isNotFound()) return <NotFoundScreen what="list" />;
  if (error) return <p className="text-loss">{error.message}</p>;
  if (loading && !list) return <p className="text-gray-500">Loading…</p>;
  if (!list) return null;

  const mine = user?.id === list.owner.id;
  const isDraft = list.publishedAt === null;

  async function onLike() {
    setBusy(true);
    try {
      const r = await api.toggleListLike(list!.id);
      setData({ ...list!, likeCount: r.likeCount, likedByMe: r.liked });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not like the list.');
    }
    setBusy(false);
  }

  async function onCopy() {
    setBusy(true);
    try {
      const copy = await api.copyList(list!.id);
      navigate(`/lists/${copy.id}`, { state: { edit: true } });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not copy the list.');
      setBusy(false);
    }
  }

  async function onDelete() {
    await api.deleteList(list!.id); 
    navigate('/lists', { replace: true });
  }

  function onSaved(saved: ListDTO) {
    setData(saved);
    setEditing(false);
    navigate(location.pathname, { replace: true, state: null });
  }

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl mb-2">
              {isDraft ? <span className="px-2 py-0.5 rounded bg-gray-200 text-gray-700 text-2xl">Draft</span> : dateTime(list.publishedAt)}
            </h1>
            <p className="flex items-center gap-2 text-gray-600">
              <Avatar username={list.owner.username} avatarUrl={list.owner.avatarUrl} size={28} />
              <Link to={`/investors/${list.owner.id}`} className="font-semibold hover:underline">{list.owner.username}</Link>
              <span>· {isDraft ? 'saved' : 'updated'} {shortDate(list.savedAt)}</span>
            </p>
            {list.description && <p className="mt-3">{list.description}</p>}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* published list: a guest sees the count, a logged-in user gets the Like button */}
            {!isDraft && !user && <span className="text-gray-600 text-sm">{list.likeCount} likes</span>}
            {!isDraft && user && (
              <button onClick={onLike} disabled={busy} aria-pressed={list.likedByMe}
                className={list.likedByMe ? `${btn} bg-red-50 border-wolfie text-wolfie` : btn}>
                {list.likedByMe ? '♥' : '♡'} Like ({list.likeCount})
              </button>
            )}
            {user && <button onClick={onCopy} disabled={busy} className={btn}>Copy</button>}
            {mine && isDraft && <button onClick={() => setEditing(true)} className={btn}>Edit</button>}
            {mine && <button onClick={() => setDeleting(true)} className={`${btn} text-loss`}>Delete</button>}
          </div>
        </div>
        {actionError && <p role="alert" className="mt-3 text-loss">{actionError}</p>}
      </Card>

      <Card title={`${list.items.length} stocks`}>
        {list.items.length === 0 ? (
          <p className="text-gray-600">No stocks yet.{mine && isDraft && ' Click Edit to add some.'}</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="text-gray-500 border-b border-gray-200">
              <tr>
                <th className="py-2 pr-3 font-normal">#</th>
                <th className="py-2 pr-3 font-normal">Symbol</th>
                <th className="py-2 pr-3 font-normal">Name</th>
                <th className="py-2 pr-3 font-normal">Rating</th>
                <th className="py-2 pr-3 font-normal text-right">Price</th>
                <th className="py-2 pr-3 font-normal text-right">Day</th>
                <th className="py-2 pr-3 font-normal text-right">Target</th>
                <th className="py-2 font-normal">Note</th>
              </tr>
            </thead>
            <tbody>
              {list.items.map((i, k) => (
                <tr key={i.symbol} className="border-b border-gray-100 last:border-0">
                  <td className="py-2 pr-3 text-gray-500">{k + 1}</td>
                  <td className="py-2 pr-3"><Link to={`/stocks/${i.symbol}`} className="font-bold text-wolfie hover:underline">{i.symbol}</Link></td>
                  <td className="py-2 pr-3">{i.name}</td>
                  <td className="py-2 pr-3 font-semibold">{ratingLabel(i.rating)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{money(i.price)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums"><Change value={i.dayChange} /></td>
                  <td className="py-2 pr-3 text-right tabular-nums">{money(i.targetPrice)}</td>
                  <td className="py-2 text-gray-600">{i.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {!isDraft && <CommentSection target={{ kind: 'list', id: list.id }} />}

      {editing && mine && isDraft && <EditListModal list={list} onSaved={onSaved} onClose={() => setEditing(false)} />}
      {deleting && (
        <ConfirmModal title="Delete List?" confirmLabel="Delete List"
          message={<>Are you sure you want to permanently delete this list? Its comments and likes will be deleted too. This cannot be undone.</>}
          onConfirm={onDelete} onCancel={() => setDeleting(false)} />
      )}
    </div>
  );
}