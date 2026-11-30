// Welcome Screen ("/"): the landing page. Log In, Create Account, or Continue as Guest (2.5).
import { Link } from 'react-router';
import { useAuth } from '@/context/AuthContext';

export default function WelcomeScreen() {
  const { user } = useAuth();

  // TODO 1: big "Wolfiehood" title + one line about the site + "$100,000 simulated cash" note
  // TODO 2: guest (user === null): 3 big links
  //           Log In -> /login     Create Account -> /register     Continue as Guest -> /markets
  // TODO 3: logged in: "Welcome back, {user.username}" + links to /portfolio and /markets
  return <h1 className="text-3xl">Welcome — TODO</h1>;
}