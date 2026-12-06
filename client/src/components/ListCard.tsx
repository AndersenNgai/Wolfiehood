// One list in a grid of results: owner avatar + name, published date, first few stocks, likes, comments.
import { Link } from 'react-router';
import type { ListDTO } from '@/types';
import Avatar from './Avatar';
import { dateTime, shortDate } from '@/lib/DateUtil';

export default function ListCard({ list }: { list: ListDTO }) {
  const firstFive = list.items.slice(0, 5).map(i => i.symbol).join(', ');
  const moreItems = list.items.length - 5;
  return (
    <Link to={`/lists/${list.id}`} className="block bg-white rounded-lg shadow-sm p-5 hover:shadow-md transition-shadow">
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="font-bold">
          {list.publishedAt ? dateTime(list.publishedAt) : <span className="px-2 py-0.5 rounded bg-gray-200 text-gray-700 text-sm">Draft</span>}
        </span>
      </div>
      <div className="flex items-center gap-2 text-sm text-gray-600 mb-2">
        <Avatar username={list.owner.username} avatarUrl={list.owner.avatarUrl} size={22} />
        <p className="text-gray-600">{list.owner.username}</p>
      </div>
      {list.description && <p className="text-sm mb-2 line-clamp-2">{list.description}</p>}
      <p className="text-sm font-semibold">{firstFive || 'No stocks yet'}{moreItems > 0 && <span className="font-normal text-gray-500"> and {moreItems} more</span>}</p>
      <p className="text-xs text-gray-500 mt-2">
        {list.items.length} stocks · {list.likeCount} likes · {list.commentCount} comments · updated {shortDate(list.savedAt)}
      </p>
    </Link>
  );
}