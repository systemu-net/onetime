import { getCurrentUserApi } from "@/apis/authentication";
import { setCachedUser } from "@/utils/userCache";
import { useCookies } from 'react-cookie';
import { FAN_HOME_ROUTE, LOGIN_ROUTE } from '../routes';

import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

type ProtectedRouteProps = {
  children: JSX.Element;
  loginPath?: string;
  // Restrict to specific roles. OMIT to allow any authenticated user — the default for a
  // user's own pages, since every account is a `member` by default. Reserve an explicit
  // list (e.g. ["admin"]) for a genuinely admin-only surface.
  allowedRoles?: ('admin' | 'sales' | 'member')[];
  // Fan accounts (signed up on a creator's page) have their own corner and
  // don't see the link tools until they make a page; only routes that say
  // so let them in (CREATOR_PAGES.md, phase 1).
  allowFans?: boolean;
};

interface UserInfo {
  id: number;
  email: string;
  role: 'admin' | 'sales' | 'member';
  onboarding?: 'creator' | 'fan';
  created_at: string;
  updated_at: string;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  allowedRoles,
  allowFans = false,
  loginPath = LOGIN_ROUTE,
}) => {
  const [cookies, setCookie, removeCookie] = useCookies(['token', 'email', 'plan']);
  const [user, setUser] = useState<UserInfo | null>(null); // Explicitly allow null for initial state
  const [loading, setLoading] = useState(true); // Loading state to avoid showing error prematurely
  const navigate = useNavigate();

  useEffect(() => {
    let current = true;
    const signIn = () => {
      if (!current) return;
      if (cookies.token) removeCookie('token', { path: '/' });
      navigate(loginPath, { replace: true });
    };
    const fetchUser = async () => {
      try {
        const [response, error] = await getCurrentUserApi(cookies.token);
        if (!current) return;

        if (error) {
          console.error('Error fetching user:', error);
          signIn();
        } else if (response) {
          // @ts-expect-error: response might not have a json method
          const data = await response.json();
          if (!current) return;
          if (data.user?.onboarding === 'fan' && !allowFans) {
            navigate(FAN_HOME_ROUTE, { replace: true });
            return;
          }
          setCachedUser(data.user);
          setUser(data.user);
          setCookie('email', data.user.email);
          setCookie('plan', data.user.plan);
        } else {
          console.error('Unexpected response structure');
          signIn();
        }
      } catch (error) {
        console.error('Fetch error:', error);
        signIn();
      } finally {
        if (current) setLoading(false);
      }
    };

    if (!cookies.token) {
      signIn();
    } else {
      fetchUser();
    }
    return () => { current = false; };
  }, [cookies.token, navigate, removeCookie, setCookie, allowFans, loginPath]);

  if (loading) {
    return ''; // Loading state while fetching user info
  }

  // Unauthenticated users were already redirected to login by the effect above; this is a
  // fallback. An authenticated user passes when the route names no roles, or names one it holds.
  if (!user) {
    return <h1>Error 404 -- Page Not Found</h1>;
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <h1>Error 404 -- Page Not Found</h1>;
  }
  return children;
};

export default ProtectedRoute;
