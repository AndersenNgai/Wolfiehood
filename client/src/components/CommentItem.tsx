// One comment + its replies (one level). Owner can Edit / Delete; logged-in users can Like and Reply.
import { useState } from 'react';
import { api } from '@/api';
import type { CommentDTO } from '@/types';
import { useAuth } from '@/context/AuthContext';
import Avatar from './Avatar';
import CommentForm from './CommentForm';
import ConfirmModal from './ConfirmModal';
import { timeAgo } from '@/lib/DateUtil';

interface Props {
  comment: CommentDTO;
  isReply?: boolean;     // replies can't be replied to
  onChange(): void;      // something changed -> parent reloads
}

export default function CommentItem({ comment, isReply = false, onChange }: Props) {
  const { user } = useAuth();
  // TODO 1: mine = user?.id === comment.author.id
  // TODO 2: state: editing, replying, confirmDelete
  // TODO 3: like:   await api.toggleCommentLike(id) -> onChange()
  //         edit:   await api.editComment(id, text) -> onChange()
  //         reply:  await api.postComment(target?, text, comment.id)  (hint: pass a reply callback down instead)
  //         delete: Verify Delete Comment modal -> await api.deleteComment(id) -> onChange()
  // TODO 4: draw: Avatar, author name, timeAgo, "(edited)", text, like count, buttons,
  //         then comment.replies.map(r => <CommentItem comment={r} isReply ... />)
  return <div className="py-3 border-b">TODO: {comment.text}</div>;
}