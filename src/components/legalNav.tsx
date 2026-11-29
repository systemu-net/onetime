// The tabs between the legal pages (Terms, Privacy, Cookies, User Policy),
// in the site's current look: the open one filled, the rest outlined.
import { COOKIES_ROUTE, PRIVACY_ROUTE, TERMS_ROUTE, USER_POLICY_ROUTE } from '@/routes';
import { Link, useLocation } from 'react-router-dom';

const LegalNav = () => {
    const location = useLocation();

    const navItems = [
        { path: TERMS_ROUTE, label: 'Terms of Service' },
        { path: PRIVACY_ROUTE, label: 'Privacy Policy' },
        { path: COOKIES_ROUTE, label: 'Cookie Policy' },
        { path: USER_POLICY_ROUTE, label: 'User Policy' },
    ];

    return (
        <nav aria-label="Legal pages" className="mx-auto flex max-w-[860px] flex-wrap justify-center gap-2 px-5 pt-8">
            {navItems.map((item) => {
                const active = location.pathname === item.path;
                return (
                    <Link
                        key={item.path}
                        to={item.path}
                        aria-current={active ? 'page' : undefined}
                        className={
                            active
                                ? 'rounded-full bg-ink px-4 py-2 text-[13.5px] font-semibold text-canvas-2 dark:bg-zinc-100 dark:text-zinc-900'
                                : 'rounded-full border border-dashline bg-canvas-2 px-4 py-2 text-[13.5px] font-medium text-ink-2 transition hover:border-ink/40 hover:text-ink dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-white'
                        }
                    >
                        {item.label}
                    </Link>
                );
            })}
        </nav>
    );
};

export default LegalNav;
