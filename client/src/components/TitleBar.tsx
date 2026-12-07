// 2.6 Navigate Site: always on top. Logo -> Welcome Screen; Markets, Trending, Lists, Investors,
// and Portfolio (logged-in only). The current screen's button is highlighted.
// Avatar circle opens a menu: guest -> Log In / Create Account; user -> Edit Account / Log Out.
import { useState, useEffect, useRef } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { useAuth } from '@/context/AuthContext';
import Avatar from './Avatar';

export default function TitleBar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const tab = ({ isActive }: { isActive: boolean }) =>
  `px-4 py-2 rounded-md font-semibold ${isActive ? 'bg-wolfie-dark' : 'hover:bg-white/10'}`;
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);   // cleanup when TitleBar goes away
  }, []);

  async function handleLogout() {
    setOpen(false);
    setLogoutError(null);
    navigate('/', { replace: true });
    try {
      await logout();
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : 'Could not log out.');
    }
  }

  return (
    <header className="bg-wolfie text-white">
      <nav className="mx-auto max-w-7xl flex items-center gap-2 px-6 h-16">
        <Link to="/" className="flex items-center gap-3 mr-6">
          <span className="font-serif italic text-3xl">Wolfiehood</span>
        </Link>
        {user && <NavLink to="/portfolio" className={tab}>Portfolio</NavLink>}
        <NavLink to="/markets"   className={tab}>Markets</NavLink>
        <NavLink to="/trending"  className={tab}>Trending</NavLink>
        <NavLink to="/lists"     className={tab}>Lists</NavLink>
        <NavLink to="/investors" className={tab}>Investors</NavLink>
        <div className="ml-auto relative" ref={menuRef}>
          <button onClick={() => setOpen(o => !o)} aria-label="Account menu" aria-expanded={open} className="block rounded-full">
            <Avatar username={user?.username ?? null} avatarUrl={user?.avatarUrl ?? null} size={40} />
          </button>

          {open && (
            <div role="menu" className="absolute right-0 mt-2 w-48 rounded-md bg-white text-gray-800 shadow-lg py-1 z-50">
              {user ? (
                <>
                  <p className="px-4 py-2 text-sm text-gray-500 border-b truncate">{user.username}</p>
                  <Link role="menuitem" to="/account" state={{ from: location.pathname + location.search }} className="block px-4 py-2 hover:bg-gray-100">Edit Account</Link>
                  <button role="menuitem" onClick={handleLogout} className="w-full text-left px-4 py-2 hover:bg-gray-100">Log Out</button>
                </>
              ) : (
                <>
                  <Link role="menuitem" to="/login" className="block px-4 py-2 hover:bg-gray-100">Log In</Link>
                  <Link role="menuitem" to="/register" className="block px-4 py-2 hover:bg-gray-100">Create Account</Link>
                </>
              )}
            </div>
          )}
        </div>
      </nav>
      {logoutError && <p role="alert" className="bg-red-800 px-6 py-2 text-center text-sm">{logoutError}</p>}
    </header>
  );
}