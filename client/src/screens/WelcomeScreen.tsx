// Welcome Screen ("/"): the landing page. Log In, Create Account, or Continue as Guest (2.5).
import { Link } from 'react-router';
import { useAuth } from '@/context/AuthContext';

const bigButtonClass = 'px-6 py-3 rounded-md font-semibold text-lg text-center';

export default function WelcomeScreen() {
  const { user } = useAuth();
  return (
    <div className="flex flex-col items-center text-center py-20">
      <h1 className="font-serif italic text-7xl text-wolfie mb-4">Wolfiehood</h1>
      <p className="text-xl text-gray-600 mb-2">Research stocks, share recommendation lists, and trade with pretend money.</p>
      <p className="text-sm text-gray-500 mb-10">Every account starts with $100,000 of simulated money. Nothing here is financial advice.</p>

      {user ? (
        <>
          <p className="mb-4">Welcome back, <b>{user.username}</b>.</p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link to="/portfolio" className={`${bigButtonClass} bg-wolfie text-white hover:bg-wolfie-dark`}>My Portfolio</Link>
            <Link to="/markets" className={`${bigButtonClass} border border-gray-300 bg-white hover:bg-gray-50`}>Markets</Link>
          </div>
        </>
      ) : (
        <div className="flex flex-wrap justify-center gap-3">
          <Link to="/register" className={`${bigButtonClass} bg-wolfie text-white hover:bg-wolfie-dark`}>Create Account</Link>
          <Link to="/login" className={`${bigButtonClass} border border-gray-300 bg-white hover:bg-gray-50`}>Log In</Link>
          <Link to="/markets" className={`${bigButtonClass} border border-gray-300 bg-white hover:bg-gray-50`}>Continue as Guest</Link>
        </div>
      )}
    </div>
  );
}