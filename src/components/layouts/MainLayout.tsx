// The app shell: the left navigation and the page.
//
// The navigation is grouped by job and shows about seven things at a glance —
// Home and your own page first, then what you earn, then the ways to grow,
// and a Settings group that stays folded until you need it. Fewer, clearer
// choices beat a flat list of everything: people scan a menu, they don't
// memorise it, and grouping is what makes the scan short. The personal page
// leads (owner, 2026-11-28): campaigns and links are there to grow it.
//
// The same component draws the desktop sidebar and the phone drawer.

import {
    Dialog,
    DialogBackdrop,
    DialogPanel,
    Menu,
    MenuButton,
    MenuItem,
    MenuItems,
    TransitionChild,
} from "@headlessui/react";
import {
    ArrowRightStartOnRectangleIcon,
    ArrowTopRightOnSquareIcon,
    Bars3Icon,
    BanknotesIcon,
    BoltIcon,
    BookmarkIcon,
    ChevronDownIcon,
    CodeBracketIcon,
    Cog6ToothIcon,
    CreditCardIcon,
    CursorArrowRaysIcon,
    GlobeAltIcon,
    EllipsisHorizontalIcon,
    HomeIcon,
    LinkIcon,
    MegaphoneIcon,
    PencilSquareIcon,
    PhotoIcon,
    PlusIcon,
    PresentationChartLineIcon,
    FlagIcon,
    RectangleGroupIcon,
    UserGroupIcon,
    XMarkIcon,
} from "@heroicons/react/24/outline";
import { type ComponentType, type SVGProps, useCallback, useEffect, useId, useState } from "react";
import { useCookies } from "react-cookie";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { getCurrentUserApi, logoutApi } from "../../apis/authentication";
import ThinlyLogo from "../brand/ThinlyLogo";
import BillingAlert from "../billing/BillingAlert";
import UpgradePrompt from "../billing/UpgradePrompt";
import {
    BILLING_ROUTE,
    CUSTOM_DOMAIN_ROUTE,
    CAMPAIGNS_HUB_ROUTE,
    DASHBOARD_ROUTE,
    DEVELOPERS_ROUTE,
    EARNINGS_ROUTE,
    MEMBERS_ROUTE,
    LANDING_ROUTE,
    LINKS_ROUTE,
    PAGES_ROUTE,
    PIXELS_ROUTE,
    POST_NEW_ROUTE,
    POSTS_ROUTE,
    PROFILE_ROUTE,
    profilePath,
    SALES_ROUTE,
    ADMIN_REPORTS_ROUTE,
    ADMIN_PAGE_SPEED_ROUTE,
    FAN_HOME_ROUTE,
} from "../../routes";
import NotificationsBell from "../social/NotificationsBell";
import SearchButton from "../discovery/SearchButton";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import { User } from "../../types";
import {
    getCachedUser,
    invalidateUserCache,
    setCachedUser,
    USER_CACHE_VERSION_KEY_EXPORT,
} from "../../utils/userCache";
import ThemeToggle from "../ThemeToggle";

type Icon = ComponentType<SVGProps<SVGSVGElement>>;

interface NavItem {
    name: string;
    href: string;
    icon: Icon;
    /** Opens in a new tab, so it never counts as "here". */
    external?: boolean;
    /** Other paths that count as this item (the composer counts as "Your page"). */
    match?: string[];
}

interface NavGroup {
    key: string;
    label?: string;
    items: NavItem[];
    /** Folded until opened (or until you're on one of its pages). */
    collapsible?: boolean;
}

const SETTINGS_OPEN_KEY = "thinly:nav:settings-open";

// Whether this page load has asked the server for the account yet (see fetchUser).
let userCheckedThisLoad = false;

function isStaff(user: User | null) {
    return user?.role === "admin" || user?.role === "sales";
}

// Step 1–2: grouped by job, seven things visible. "Plans" and "Billing" were
// two doors to one room (now "Plan & billing", which links to the plans).
function navGroups(user: User | null): NavGroup[] {
    const groups: NavGroup[] = [
        {
            key: "start",
            items: [
                { name: "Home", href: DASHBOARD_ROUTE, icon: HomeIcon },
                // Step 3: the page your audience sees, one click away, and
                // edited right there (posts, links, support and all).
                ...(user?.handle
                    ? [{ name: "Your page", href: profilePath(user.handle), icon: PhotoIcon, match: [POSTS_ROUTE] }]
                    : []),
            ],
        },
        {
            key: "earn",
            label: "Earn",
            items: [
                { name: "Earnings", href: EARNINGS_ROUTE, icon: BanknotesIcon },
                // Tiers and the people who pay every month (creator pages,
                // phase 3), for creators with memberships switched on.
                ...(user?.members_enabled ? [{ name: "Members", href: MEMBERS_ROUTE, icon: UserGroupIcon }] : []),
            ],
        },
        {
            key: "grow",
            label: "Grow",
            items: [
                { name: "Campaigns", href: CAMPAIGNS_HUB_ROUTE, icon: MegaphoneIcon },
                { name: "Links", href: LINKS_ROUTE, icon: LinkIcon },
                // Not sold any more (2026-11-28): only accounts that already
                // have a landing page see it, and their pages keep working.
                ...(user?.has_landing_pages ? [{ name: "Landing pages", href: PAGES_ROUTE, icon: RectangleGroupIcon }] : []),
            ],
        },
        // Step 4: set once, rarely opened — folded by default.
        {
            key: "settings",
            label: "Settings",
            collapsible: true,
            items: [
                { name: "Your domain", href: CUSTOM_DOMAIN_ROUTE, icon: GlobeAltIcon },
                { name: "Plan & billing", href: BILLING_ROUTE, icon: CreditCardIcon },
                { name: "Pixels", href: PIXELS_ROUTE, icon: CursorArrowRaysIcon },
                { name: "Developers", href: DEVELOPERS_ROUTE, icon: CodeBracketIcon },
            ],
        },
    ];
    // Step 7: the thin.ly team's own tools stay out of customers' way.
    if (isStaff(user)) {
        const items: NavItem[] = [{ name: "Sales cockpit", href: SALES_ROUTE, icon: PresentationChartLineIcon }];
        // Reports about pages (CREATOR_PAGES.md §11): admins only.
        if (user?.role === "admin") {
            items.push({ name: "Reports", href: ADMIN_REPORTS_ROUTE, icon: FlagIcon });
            // How fast creator pages are for real visitors (§12).
            items.push({ name: "Page speed", href: ADMIN_PAGE_SPEED_ROUTE, icon: BoltIcon });
        }
        groups.push({ key: "team", label: "Team", items });
    }
    return groups;
}

// The item for the current page: the longest href the path equals or sits
// under, so /campaigns/12 lights up "Campaigns" and /pages/create "Landing pages".
function activeNavHref(pathname: string, groups: NavGroup[]): string | null {
    let best: string | null = null;
    const under = (path: string) => pathname === path || pathname.startsWith(`${path}/`);
    for (const item of groups.flatMap((group) => group.items)) {
        if (item.external) continue;
        const match = item.href === "/" ? pathname === "/" : under(item.href) || (item.match ?? []).some(under);
        if (match && (best === null || item.href.length > best.length)) best = item.href;
    }
    return best;
}

function classNames(...classes: (string | false | null | undefined)[]) {
    return classes.filter(Boolean).join(" ");
}

// Step 5: one icon set, one clear "you are here".
const ITEM =
    "group flex items-center gap-x-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-600";
const ITEM_ACTIVE = "bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-200";
const ITEM_IDLE =
    "text-gray-700 hover:bg-gray-100/80 hover:text-gray-900 dark:text-zinc-300 dark:hover:bg-zinc-900 dark:hover:text-white";

function NavLink({ item, active, onNavigate }: { item: NavItem; active: boolean; onNavigate?: () => void }) {
    const icon = (
        <item.icon
            aria-hidden="true"
            className={classNames(
                "size-5 shrink-0",
                active ? "text-violet-600 dark:text-violet-300" : "text-gray-400 group-hover:text-gray-600 dark:text-zinc-500 dark:group-hover:text-zinc-300",
            )}
        />
    );
    if (item.external) {
        return (
            <a href={item.href} target="_blank" rel="noreferrer" onClick={onNavigate} className={classNames(ITEM, ITEM_IDLE)}>
                {icon}
                <span className="flex-1">{item.name}</span>
                <ArrowTopRightOnSquareIcon aria-hidden="true" className="size-4 text-gray-400 dark:text-zinc-500" />
                <span className="sr-only">(opens in a new tab)</span>
            </a>
        );
    }
    return (
        <Link
            to={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={classNames(ITEM, active ? ITEM_ACTIVE : ITEM_IDLE)}
        >
            {icon}
            {item.name}
        </Link>
    );
}

function readSettingsOpen(): boolean {
    try {
        return localStorage.getItem(SETTINGS_OPEN_KEY) === "1";
    } catch {
        return false;
    }
}

function NavGroupBlock({
    group,
    activeHref,
    onNavigate,
}: {
    group: NavGroup;
    activeHref: string | null;
    onNavigate?: () => void;
}) {
    const panelId = useId();
    const holdsActive = group.items.some((item) => item.href === activeHref);
    const [open, setOpen] = useState(() => !group.collapsible || holdsActive || readSettingsOpen());

    // Landing on a settings page from elsewhere opens the group it lives in.
    useEffect(() => {
        if (holdsActive) setOpen(true);
    }, [holdsActive]);

    const toggle = () => {
        setOpen((value) => {
            try {
                localStorage.setItem(SETTINGS_OPEN_KEY, value ? "0" : "1");
            } catch {
                /* remembered for this page only */
            }
            return !value;
        });
    };

    const list = (
        <ul role="list" id={panelId} className="space-y-0.5">
            {group.items.map((item) => (
                <li key={item.name}>
                    <NavLink item={item} active={item.href === activeHref} onNavigate={onNavigate} />
                </li>
            ))}
        </ul>
    );

    if (group.collapsible) {
        return (
            <li>
                <button
                    type="button"
                    onClick={toggle}
                    aria-expanded={open}
                    aria-controls={panelId}
                    className={classNames(ITEM, ITEM_IDLE, "w-full")}
                >
                    <Cog6ToothIcon aria-hidden="true" className="size-5 shrink-0 text-gray-400 group-hover:text-gray-600 dark:text-zinc-500" />
                    <span className="flex-1 text-left">{group.label}</span>
                    <ChevronDownIcon
                        aria-hidden="true"
                        className={classNames("size-4 text-gray-400 transition-transform", open && "rotate-180")}
                    />
                </button>
                {open && <div className="ml-3 mt-0.5 border-l border-gray-200 pl-2 dark:border-zinc-800">{list}</div>}
            </li>
        );
    }

    return (
        <li>
            {group.label && (
                <div className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-gray-400 dark:text-zinc-500">
                    {group.label}
                </div>
            )}
            {list}
        </li>
    );
}

// The one big button is for the page: a new post. Campaigns start from the
// Campaigns screen now (2026-11-28), so accounts without posts get no button.
function NewPostButton({ onNavigate }: { onNavigate?: () => void }) {
    return (
        <Link
            to={POST_NEW_ROUTE}
            onClick={onNavigate}
            className="flex items-center justify-center gap-1.5 rounded-full bg-gradient-to-br from-violetBrand to-violetBrand-2 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_4px_16px_rgba(124,58,237,0.25)] transition hover:shadow-[0_8px_24px_rgba(124,58,237,0.35)]"
        >
            <PlusIcon aria-hidden="true" className="size-4" />
            New post
        </Link>
    );
}

// Step 6: who you're signed in as, and a way out — the bell that did nothing is gone.
function AccountMenu({ user, userLoading, email }: { user: User | null; userLoading: boolean; email?: string }) {
    const [cookies, , removeCookie] = useCookies(["token"]);
    const navigate = useNavigate();
    const name = user?.handle ? `@${user.handle}` : email || "Your account";

    const signOut = async () => {
        try {
            await logoutApi(cookies.token);
        } catch {
            /* signed out here either way */
        }
        invalidateUserCache();
        removeCookie("token", { path: "/" });
        navigate(LANDING_ROUTE);
    };

    return (
        <div className="flex items-center gap-1 border-t border-gray-200 pt-3 dark:border-zinc-800">
            <Menu as="div" className="relative min-w-0 flex-1">
                <MenuButton className="flex w-full min-w-0 items-center gap-2.5 rounded-lg p-1.5 text-left transition-colors hover:bg-gray-100/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-600 dark:hover:bg-zinc-900">
                    {userLoading ? (
                        <div className="size-8 animate-pulse rounded-full bg-gray-200 dark:bg-zinc-800" />
                    ) : user?.avatar_url ? (
                        <img src={user.avatar_url} alt="" className="size-8 rounded-full bg-gray-50 object-cover" />
                    ) : (
                        <div className="flex size-8 items-center justify-center rounded-full bg-violet-600 text-sm font-semibold text-white">
                            {(email?.[0] || "U").toUpperCase()}
                        </div>
                    )}
                    <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-gray-900 dark:text-zinc-100">{name}</span>
                        {email && <span className="block truncate text-[11.5px] text-gray-500 dark:text-zinc-400">{email}</span>}
                    </span>
                    <EllipsisHorizontalIcon aria-hidden="true" className="size-5 shrink-0 text-gray-400" />
                    <span className="sr-only">Account menu</span>
                </MenuButton>
                <MenuItems
                    anchor="top start"
                    className="z-[70] w-60 rounded-xl bg-white p-1.5 text-sm shadow-lg ring-1 ring-black/5 focus:outline-none dark:bg-zinc-900 dark:ring-white/10 [--anchor-gap:6px]"
                >
                    <MenuItem>
                        <Link
                            to={user?.handle ? profilePath(user.handle) : PROFILE_ROUTE}
                            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-gray-700 data-[focus]:bg-gray-100 dark:text-zinc-200 dark:data-[focus]:bg-zinc-800"
                        >
                            <PencilSquareIcon aria-hidden="true" className="size-4 text-gray-400" /> Edit my page
                        </Link>
                    </MenuItem>
                    <MenuItem>
                        <Link
                            to={FAN_HOME_ROUTE}
                            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-gray-700 data-[focus]:bg-gray-100 dark:text-zinc-200 dark:data-[focus]:bg-zinc-800"
                        >
                            <BookmarkIcon aria-hidden="true" className="size-4 text-gray-400" /> Following & saved
                        </Link>
                    </MenuItem>
                    <MenuItem>
                        <Link
                            to={BILLING_ROUTE}
                            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-gray-700 data-[focus]:bg-gray-100 dark:text-zinc-200 dark:data-[focus]:bg-zinc-800"
                        >
                            <CreditCardIcon aria-hidden="true" className="size-4 text-gray-400" /> Plan & billing
                        </Link>
                    </MenuItem>
                    <MenuItem>
                        <button
                            type="button"
                            onClick={signOut}
                            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-gray-700 data-[focus]:bg-gray-100 dark:text-zinc-200 dark:data-[focus]:bg-zinc-800"
                        >
                            <ArrowRightStartOnRectangleIcon aria-hidden="true" className="size-4 text-gray-400" /> Sign out
                        </button>
                    </MenuItem>
                </MenuItems>
            </Menu>
            <ThemeToggle />
        </div>
    );
}

function SidebarNav({
    user,
    userLoading,
    email,
    onNavigate,
    tools,
}: {
    user: User | null;
    userLoading: boolean;
    email?: string;
    onNavigate?: () => void;
    /** The desktop sidebar carries search and the bell; the phone has them in its top bar. */
    tools?: React.ReactNode;
}) {
    const { pathname } = useLocation();
    const groups = navGroups(user);
    const activeHref = activeNavHref(pathname, groups);

    return (
        <div className="flex grow flex-col gap-y-5 overflow-y-auto border-r border-gray-200 bg-white px-5 pb-4 dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex h-16 shrink-0 items-center justify-between">
                <Link to="/" onClick={onNavigate} className="logo text-ink dark:text-white" aria-label="thin.ly home">
                    <ThinlyLogo height={34} />
                </Link>
                {tools}
            </div>
            {user?.posts_enabled && <NewPostButton onNavigate={onNavigate} />}
            <nav aria-label="Main" className="flex flex-1 flex-col">
                <ul role="list" className="flex flex-1 flex-col gap-y-6">
                    {groups.map((group) => (
                        <NavGroupBlock key={group.key} group={group} activeHref={activeHref} onNavigate={onNavigate} />
                    ))}
                </ul>
            </nav>
            <AccountMenu user={user} userLoading={userLoading} email={email} />
        </div>
    );
}

const MainLayout = ({ children }) => {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [cookies] = useCookies(["token", "email"]);
    // One bell at a time (it checks for news every minute): the sidebar's on
    // a wide screen, the top bar's on a phone.
    const wide = useMediaQuery("(min-width: 1024px)");
    const [user, setUser] = useState<User | null>(null);
    const [userLoading, setUserLoading] = useState(true);

    const fetchUser = useCallback(async () => {
        if (!cookies.token) {
            setUserLoading(false);
            return;
        }

        // The saved copy draws the nav at once. Once per page load it's
        // checked again in the background, so something switched on for
        // this account since (posts, members) appears without signing out.
        const cachedUser = getCachedUser();
        if (cachedUser) {
            setUser(cachedUser);
            setUserLoading(false);
            if (userCheckedThisLoad) return;
        } else {
            setUserLoading(true);
        }
        userCheckedThisLoad = true;

        const [response, error] = await getCurrentUserApi(cookies.token);
        if (!error && response && typeof response !== "string") {
            const data = await response.json();
            setUser(data.user);
            setCachedUser(data.user);
        }
        setUserLoading(false);
    }, [cookies.token]);

    useEffect(() => {
        fetchUser();
    }, [fetchUser]);

    // Another tab changed the account (new avatar, new handle): fetch it again.
    useEffect(() => {
        const handleStorageChange = (e: StorageEvent) => {
            if (e.key !== USER_CACHE_VERSION_KEY_EXPORT || !cookies.token) return;
            (async () => {
                setUserLoading(true);
                const [response, error] = await getCurrentUserApi(cookies.token);
                if (!error && response && typeof response !== "string") {
                    const data = await response.json();
                    setUser(data.user);
                    setCachedUser(data.user);
                }
                setUserLoading(false);
            })();
        };
        window.addEventListener("storage", handleStorageChange);
        return () => window.removeEventListener("storage", handleStorageChange);
    }, [cookies.token]);

    const closeDrawer = () => setSidebarOpen(false);

    return (
        <>
            <div className="text-primary dark:text-gray-200 font-rubik bg-zinc-100 dark:bg-zinc-950 min-h-svh">
                {/* Phone: the same navigation in a drawer */}
                <Dialog open={sidebarOpen} onClose={setSidebarOpen} className="relative z-50 lg:hidden">
                    <DialogBackdrop
                        transition
                        className="fixed inset-0 bg-gray-900/80 transition-opacity duration-300 ease-linear data-[closed]:opacity-0"
                    />
                    <div className="fixed inset-0 flex">
                        <DialogPanel
                            transition
                            className="relative mr-16 flex w-full max-w-xs flex-1 transform transition duration-300 ease-in-out data-[closed]:-translate-x-full"
                        >
                            <TransitionChild>
                                <div className="absolute left-full top-0 flex w-16 justify-center pt-5 duration-300 ease-in-out data-[closed]:opacity-0">
                                    <button type="button" onClick={closeDrawer} className="-m-2.5 p-2.5">
                                        <span className="sr-only">Close menu</span>
                                        <XMarkIcon aria-hidden="true" className="size-6 text-white" />
                                    </button>
                                </div>
                            </TransitionChild>
                            <SidebarNav user={user} userLoading={userLoading} email={cookies.email} onNavigate={closeDrawer} />
                        </DialogPanel>
                    </div>
                </Dialog>

                {/* Desktop: fixed sidebar */}
                <div className="hidden lg:fixed lg:inset-y-0 lg:z-50 lg:flex lg:w-72 lg:flex-col">
                    <SidebarNav
                        user={user}
                        userLoading={userLoading}
                        email={cookies.email}
                        tools={
                            wide ? (
                                <div className="flex items-center gap-0.5">
                                    <SearchButton />
                                    <NotificationsBell token={cookies.token} />
                                </div>
                            ) : undefined
                        }
                    />
                </div>

                <div className="lg:pl-72">
                    <main className="pt-6 flex flex-1 h-full overflow-x-clip">
                        <div className="flex-grow h-full min-w-0">
                            <div className="w-full max-w-none px-4 sm:px-6 lg:px-8">
                                <div className="sticky top-0 z-40 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3 mb-4 bg-white/90 dark:bg-neutral-950/90 backdrop-blur supports-[backdrop-filter]:bg-white/75 border-b border-neutral-200/70 dark:border-white/[0.06] lg:hidden flex items-center justify-between">
                                    <button
                                        type="button"
                                        onClick={() => setSidebarOpen(true)}
                                        className="inline-flex items-center gap-2 rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm text-gray-700 dark:text-zinc-100"
                                    >
                                        <Bars3Icon aria-hidden="true" className="size-5" />
                                        Menu
                                    </button>
                                    <div className="flex items-center gap-2">
                                        {!wide && <SearchButton />}
                                        {!wide && <NotificationsBell token={cookies.token} />}
                                        <Link to="/" className="logo text-ink dark:text-white" aria-label="thin.ly home">
                                            <ThinlyLogo height={30} />
                                        </Link>
                                    </div>
                                </div>
                                <BillingAlert />
                                <UpgradePrompt />
                                {children}
                            </div>
                        </div>
                    </main>
                </div>
            </div>
        </>
    );
};
export default MainLayout;
