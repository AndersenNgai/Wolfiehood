// Comments on a stock or a list: 2.23 Post, 2.24 Reply, 2.25 Edit, 2.26 Delete, 2.27 Like. Sorted newest / most liked.
import { useState } from 'react';
import { api } from '@/api';
import type { CommentTarget } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { useApi } from './useApi';
import { Card } from './Layout';
import SortSelect from './SortSelect';
import Pager from './Pager';
import CommentItem from './CommentItem';
import CommentForm from './CommentForm';
import { COMMENT_SORTS } from '@/lib/constants';

export default function CommentSection({ target }: { target: CommentTarget }) {
  const { user } = useAuth();

  // TODO 1: state: sort ('newest' | 'liked'), page
  // TODO 2: load: useApi(() => api.getComments(target, sort, page), [JSON.stringify(target), sort, page])
  // TODO 3: post(text): await api.postComment(target, text) -> reload
  // TODO 4: draw: title "Comments (total)", SortSelect, <CommentForm/> only when logged in,
  //         each comment -> <CommentItem comment={c} onChange={reload} />, Pager
  return <Card title="Comments"><p>TODO</p></Card>;
}