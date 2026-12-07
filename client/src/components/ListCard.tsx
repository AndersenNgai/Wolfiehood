import { Link } from 'react-router';
import type { ListSummaryDTO } from '@/types';
import Avatar from './Avatar';
import { shortDate } from '@/lib/DateUtil';

export default function ListCard({ list }: { list: ListSummaryDTO }) {
  return (
    <Link to={`/lists/${list.id}`} className="block bg-white rounded-lg shadow-sm p-5 hover:shadow-md transition-shadow">
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="font-bold">
          {list.published ? shortDate(list.updatedAt) : <span className="px-2 py-0.5 rounded bg-gray-200 text-gray-700 text-sm">Draft</span>}
        </span>
      </div>
      <div className="flex items-center gap-2 text-sm text-gray-600 mb-2">
        <Avatar username={list.ownerUsername} avatarUrl={null} size={22} />
        <Link to={`/investors/${list.ownerId}`} className="text-gray-600 hover:underline">{list.ownerUsername}</Link>
      </div>
      {list.description && <p className="text-sm mb-2 line-clamp-2">{list.description}</p>}
      <p className="text-sm font-semibold">{list.previewSymbols.join(', ') || 'No stocks yet'}{list.stocksCount > list.previewSymbols.length && <span className="font-normal text-gray-500"> and {list.stocksCount - list.previewSymbols.length} more</span>}</p>
      <p className="text-xs text-gray-500 mt-2">
        {list.stocksCount} stocks · {list.likesCount} likes · {list.commentsCount} comments · updated {shortDate(list.updatedAt)}
      </p>
    </Link>
  );
}