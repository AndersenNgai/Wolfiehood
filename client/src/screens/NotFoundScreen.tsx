// 2.6 exception: a bad URL (or a stock / list / investor that doesn't exist) shows this instead of a blank page.
import { Link } from 'react-router';

export default function NotFoundScreen({ what = 'page' }: { what?: string }) {
  return (
    <div className="text-center py-20">
      <h1 className="text-4xl mb-3">Not found</h1>
      <p className="text-gray-600 mb-8">That {what} doesn't exist.</p>
      <Link to="/markets" className="px-5 py-2 rounded bg-wolfie text-white font-semibold hover:bg-wolfie-dark">Go to Markets</Link>
    </div>
  );
}