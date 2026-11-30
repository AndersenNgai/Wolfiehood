// One list in a grid of results: owner avatar + name, published date, first few stocks, likes, comments.
import { Link } from 'react-router';
import type { ListDTO } from '@/types';
import Avatar from './Avatar';
import { shortDate } from '@/lib/DateUtil';

export default function ListCard({ list }: { list: ListDTO }) {
  // TODO 1: whole card links to /lists/{id}
  // TODO 2: show owner (Avatar + username), "Draft" badge if publishedAt is null, else shortDate(publishedAt)
  // TODO 3: description (cut long ones), first 3 symbols + "+N more", ♥ likeCount, 💬 commentCount
  return <Link to={`/lists/${list.id}`} className="block bg-white rounded-lg p-4">TODO {list.id}</Link>;
}