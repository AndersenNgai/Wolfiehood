// 2.6 Navigate Site: always on top. Logo -> Welcome Screen; Markets, Trending, Lists, Investors,
// and Portfolio (logged-in only). The current screen's button is highlighted.
// Avatar circle opens a menu: guest -> Log In / Create Account; user -> Edit Account / Log Out.
import { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { useAuth } from '@/context/AuthContext';
import Avatar from './Avatar';

export default function TitleBar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  // TODO 1: logo <Link to="/"> "Wolfiehood"
  // TODO 2: <NavLink to="/markets" className={({ isActive }) => isActive ? '...dark...' : '...'}> for each tab
  //         Portfolio only when user !== null
  // TODO 3: avatar button (aria-label="Account menu") toggles `open`
  // TODO 4: menu: guest -> Log In, Create Account | user -> username, Edit Account (state={{ from: current page }}), Log Out
  // TODO 5: Log Out: await logout(); navigate('/', { replace: true })   (replace: Back can't return to Portfolio)
  // TODO 6 (nice): close the menu when the page changes or you click outside it
  void Link; void NavLink; void Avatar; void open; void setOpen; void logout; void navigate; void location; void user;
  return <header className="bg-wolfie text-white p-4">TitleBar — TODO</header>;
}