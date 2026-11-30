// List Screen: one list + comments. 2.15 Edit (Edit List Modal, drafts only, owner only), 2.17 Copy,
// 2.18 Delete (Verify Delete List Modal), 2.21 Like, 2.23-2.27 comments.
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api, ApiError } from '@/api';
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
import { shortDate } from '@/lib/DateUtil';

export default function ListScreen() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  // TODO 1: load: useApi(() => api.getList(id), [id]);  404 -> <NotFoundScreen what="list" />
  // TODO 2: mine = user?.id === list.owner.id;  isDraft = list.publishedAt === null
  // TODO 3: buttons:  Edit (mine && isDraft) | Delete (mine) | Copy (logged in) | Like (logged in, published)
  //         copy:   const c = await api.copyList(id); navigate(`/lists/${c.id}`)
  //         like:   await api.toggleListLike(id) -> update likeCount / likedByMe
  //         delete: ConfirmModal -> await api.deleteList(id); navigate('/lists')
  // TODO 4: table of items: # | Symbol link | Name | Rating | Target | Price | Day | Note
  // TODO 5: comments only on published lists: <CommentSection target={{ kind: 'list', id }} />
  // TODO 6: {editing && <EditListModal list={list} onSaved={...} onClose={...} />}
  return <Card title={`List ${id}`}><p>TODO</p></Card>;
}