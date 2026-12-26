/**
 * PublicProfilePage: thin.ly/@handle, for everyone, and the page's editor for
 * its owner.
 *
 * Fetches the page by handle (with the visitor's token, so the server can say
 * `is_owner`), then shows it, a private placeholder or "not found". Its owner
 * gets the same page with an owner bar and the page's edit controls in place;
 * Preview (`?view=public`) shows it exactly as visitors see it.
 */
import { PageReactions, useReactions } from '@/components/social/useReactions';
import PublicProfile, { PrivateProfileCard } from '@/components/profile/PublicProfile';
import InAppNotice from '@/components/profile/InAppNotice';
import OwnerBar from '@/components/profile/owner/OwnerBar';
import OwnerPageProvider from '@/components/profile/owner/OwnerPageProvider';
import OwnerHighlights from '@/components/profile/owner/OwnerHighlights';
import OwnerPosts from '@/components/profile/owner/OwnerPosts';
import EditPostButton from '@/components/profile/owner/EditPostButton';
import OwnerLinks from '@/components/profile/owner/OwnerLinks';
import MadeWithThinly from '@/components/brand/MadeWithThinly';
import ThinlyLogo from '@/components/brand/ThinlyLogo';
import OwnerSupport from '@/components/profile/owner/OwnerSupport';
import OwnerTiers from '@/components/profile/owner/OwnerTiers';
import PageSettingsDrawer from '@/components/profile/owner/PageSettingsDrawer';
import SupportPlaceholder from '@/components/support/SupportPlaceholder';
import MembershipPlaceholder from '@/components/memberships/MembershipPlaceholder';
import SupportCard from '@/components/support/SupportCard';
import ShopEditor from '@/components/shop/ShopEditor';
import Storefront from '@/components/shop/Storefront';
import Exclusives from '@/components/shop/Exclusives';
import SupporterComments from '@/components/support/SupporterComments';
import FanSignInSheet from '@/components/fans/FanSignInSheet';
import ProfileMoreMenu from '@/components/fans/ProfileMoreMenu';
import PostsSection, { HighlightsRow } from '@/components/posts/PostsSection';
import PostViewer from '@/components/posts/PostViewer';
import PostMembershipReturn from '@/components/posts/PostMembershipReturn';
import MembersSection from '@/components/memberships/MembersSection';
import { closeSupportSheet } from '@/components/profile/layout';
import { visibleLinks, yearFrom } from '@/components/profile/format';
import CoverEdit from '@/components/profile/owner/CoverEdit';
import { AvatarEdit, BioEdit, DetailsEdit, HandleEdit, NameEdit, SocialsEdit } from '@/components/profile/owner/HeroEdits';
import { pageSections, type PageMode } from '@/components/profile/pageSections';
import FollowButton from '@/components/social/FollowButton';
import { useFollow } from '@/components/social/useFollow';
import FollowersSheet from '@/components/social/FollowersSheet';
import HeldCommentsSheet from '@/components/social/HeldCommentsSheet';
import NotificationsBell from '@/components/social/NotificationsBell';
import SearchButton from '@/components/discovery/SearchButton';
import ToastHost from '@/components/social/ToastHost';
import { toast } from '@/components/social/toast';
import '@/components/social/social.css';
import { captureArrival } from '@/utils/attribution';
import { startWebVitals } from '@/utils/webVitals';
import { useSessionKey } from '@/hooks/useSessionKey';
import '@/components/profile/profile.css';
import '@/components/posts/posts.css';
import { getPublicProfile, isPrivateProfile } from '@/apis/profile';
import type { JoinRequest } from '@/apis/memberships';
import { joinMembership } from '@/components/memberships/join';
import { DASHBOARD_ROUTE, FAN_HOME_ROUTE, MEMBERS_ROUTE, REGISTER_ROUTE } from '@/routes';
import type { Profile, PublicProfileResponse } from '@/types';
import { getCachedUser } from '@/utils/userCache';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useCookies } from 'react-cookie';
import { Link as RouterLink, useLocation, useNavigate, useNavigationType, useParams, useSearchParams } from 'react-router-dom';
import HomePage from './HomePage';

type LoadState =
  | { status: 'loading' }
  | { status: 'not_found' }
  | { status: 'error' }
  | { status: 'ready'; data: PublicProfileResponse };

export default function PublicProfilePage() {
  const { handle: rawHandle = '' } = useParams();
  const [cookies] = useCookies(['token']);
  const session = useSessionKey(cookies.token);
  const location = useLocation();
  useEffect(() => {
    captureArrival();
  }, [location.search]);

  // This route also matches non-profile root segments.
  if (!rawHandle.startsWith('@')) return <HomePage />;
  const handle = rawHandle.slice(1);
  return <ViewerProfile key={`${session}:${handle}`} handle={handle} token={cookies.token} />;
}

function ViewerProfile({ handle, token }: { handle: string; token?: string }) {
  // `code`: /@handle/p/<code> opens that post over the page (phase 2).
  const { code } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const location = useLocation();
  // The owner's "Preview": the page exactly as visitors see it.
  const previewing = searchParams.get('view') === 'public';
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [signingIn, setSigningIn] = useState(false);
  // The first profile response can precede Stripe settlement. Refresh the goal,
  // supporter wall and members-only posts without unmounting the receipt.
  const [paymentRevision, setPaymentRevision] = useState(0);
  const onConfirmed = useCallback(() => setPaymentRevision((revision) => revision + 1), []);
  // "Join thin.ly …": what signing in is for, and what to do once it's done.
  const [signInWhy, setSignInWhy] = useState<string | undefined>(undefined);
  const afterSignIn = useRef<{ run: (jwt: string) => void; cancel: () => void } | null>(null);
  // A highlight's posts, in its order, while it's open in the viewer.
  const [sequence, setSequence] = useState<string[] | null>(null);

  // The profile stays mounted beneath a post. An author link goes to the
  // profile header, unlike Close, which returns to the same grid position.
  useEffect(() => {
    if (!code && navigationType === 'PUSH' && location.state?.fromPost) {
      setSequence(null);
      window.scrollTo({ top: 0 });
    }
  }, [code, location.state, navigationType]);

  // Only a hint while loading (page speed below); whether this is the
  // owner's page comes from the server's answer.
  const cachedUser = token ? getCachedUser() : null;
  const cachedOwner = !!cachedUser?.handle && cachedUser.handle.toLowerCase() === handle.toLowerCase();

  // Page speed from real visits (CREATOR_PAGES.md §12): the first page of the
  // visit only. Creators looking at their own page aren't counted; their
  // warm caches would make it look faster than visitors find it.
  useEffect(() => {
    if (!cachedOwner) startWebVitals(code ? 'post' : 'profile');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let active = true;
    // A handle or session change remounts this entire tree. Only a payment
    // refresh can reuse the loaded page and its open receipt.
    getPublicProfile(handle, token)
      .then((data) => active && setState({ status: 'ready', data }))
      .catch((err: unknown) => {
        if (!active) return;
        setState((current) => {
          const notFound = err instanceof Error && err.message === 'not_found';
          if (!notFound && paymentRevision && current.status === 'ready') return current;
          return { status: notFound ? 'not_found' : 'error' };
        });
      });
    return () => {
      active = false;
    };
  }, [handle, token, paymentRevision]);

  const loggedIn = Boolean(token);
  // A fan account's home is its own corner, not the link tools.
  const isFan = loggedIn && cachedUser?.onboarding === 'fan';
  // The page's owner gets it with its edit controls (fans never own a page).
  const ownerPayload =
    state.status === 'ready' && !isPrivateProfile(state.data) && state.data.is_owner === true && !isFan ? state.data : null;
  const updatePayload = useCallback(
    (change: (page: Profile) => Profile) =>
      setState((current) =>
        current.status === 'ready' && !isPrivateProfile(current.data) ? { ...current, data: change(current.data) } : current,
      ),
    [],
  );
  const [settingsOpen, setSettingsOpen] = useState(false);

  // The viewer's address follows the post on show, replacing as it moves so
  // Back closes it. Closing steps back when this page opened the post (its
  // links say so in `fromPage`), and otherwise shows the page: someone who
  // arrived on the post's own link, or from elsewhere in the app, lands on
  // the creator's page rather than wherever they were before.
  const pagePath = `/@${handle}`;
  const previewQuery = previewing ? '?view=public' : '';
  const unlock = code && searchParams.get('unlock');
  const postPath = `${pagePath}/p/${code}`;
  const unlockConfirmed = useCallback(() => {
    onConfirmed();
    navigate(postPath, { replace: true });
  }, [navigate, onConfirmed, postPath]);
  useEffect(() => {
    if (unlock !== 'cancelled' || state.status !== 'ready') return;
    navigate(postPath, { replace: true });
    toast('Membership checkout cancelled.');
  }, [navigate, postPath, state.status, unlock]);
  const fromPage = Boolean((location.state as { fromPage?: boolean } | null)?.fromPage);
  const openPost = (next: string) => navigate(`${pagePath}/p/${next}${previewQuery}`, { replace: Boolean(code), state: location.state });
  const closePost = () => {
    setSequence(null);
    if (fromPage) return navigate(-1);
    // Back to the page, still previewing if the owner was.
    navigate(pagePath + previewQuery, { replace: true });
  };
  const openHighlight = (codes: string[]) => {
    if (codes.length === 0) return;
    setSequence(codes);
    navigate(`${pagePath}/p/${codes[0]}${previewQuery}`, { state: { fromPage: true } });
  };

  // Joining needs an account (members manage it later). A visitor who isn't
  // signed in gets the one-step sheet; the action then carries on with the
  // new session. Resolves false when they close the sheet instead.
  const withAccount = (why: string | undefined, action: (jwt: string) => Promise<boolean>): Promise<boolean> => {
    if (token) return action(token);
    return new Promise((resolve, reject) => {
      afterSignIn.current?.cancel();
      afterSignIn.current = { run: (jwt) => void action(jwt).then(resolve, reject), cancel: () => resolve(false) };
      // One sheet at a time: the phone's support sheet makes way for sign-in.
      closeSupportSheet();
      setSignInWhy(why);
      setSigningIn(true);
    });
  };
  const signIn = () => {
    setSignInWhy(undefined);
    setSigningIn(true);
  };
  const signedIn = (jwt: string) => {
    const next = afterSignIn.current;
    afterSignIn.current = null;
    next?.run(jwt);
  };
  const closeSignIn = () => {
    setSigningIn(false);
    const next = afterSignIn.current;
    afterSignIn.current = null;
    next?.cancel();
  };
  // Phase 4 asks why in its own words ("to follow @maria", "to comment").
  const requireAccount = (why: string, action: (jwt: string) => Promise<boolean>) => withAccount(why, action);

  const reactions = useReactions(token, requireAccount);

  // Following this page, shared by the hero's button and the open post's.
  const pageData = state.status === 'ready' && !isPrivateProfile(state.data) ? state.data : null;
  const follow = useFollow({
    handle: pageData?.handle ?? handle,
    following: pageData?.viewer?.following ?? false,
    count: pageData?.followers_count ?? null,
    token,
    requireAccount,
  });
  // The owner's list of followers, also opened from a "followed you" notice.
  const [followersOpen, setFollowersOpen] = useState(false);
  // What the owner's hidden words held: all of it, or one post's.
  const [heldSheet, setHeldSheet] = useState<{ open: boolean; post: string | null }>({ open: false, post: null });
  useEffect(() => {
    if (ownerPayload && searchParams.get('followers') === '1') setFollowersOpen(true);
    if (ownerPayload && searchParams.get('held') === '1') setHeldSheet({ open: true, post: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(ownerPayload), searchParams]);
  const focusComment = Number(searchParams.get('comment')) || null;

  // A tier, or "Make this monthly": off to Stripe Checkout, credited to how
  // they arrived and to the post they were looking at.
  const join = (request: JoinRequest, why: string) =>
    withAccount(why, (jwt) => joinMembership(jwt, handle, request, { post_code: code }));
  const joinTier = (tierId: number) => join({ tier_id: tierId }, 'to become a member');
  const supportMonthly = (amountCents: number) => join({ monthly_amount_cents: amountCents }, 'to support every month');

  // The page, as its viewer should see it (pageSections.ts decides what shows).
  const renderPage = (data: Profile) => {
    // Safety follows ownership, not the mode: the owner never pays on their
    // own page, previewing or not.
    const isOwner = data.is_owner === true && !isFan;
    const mode: PageMode = isOwner ? (previewing ? 'preview' : 'owner') : 'visitor';
    const sections = pageSections({
      mode,
      postsEnabled: Boolean(data.posts_enabled && data.grid),
      postsCount: data.posts_count ?? 0,
      exclusivesCount: data.exclusives_count,
      shop: mode === 'owner' || Boolean(data.shop?.length || searchParams.has('shop') || searchParams.has('item')),
      linksCount: visibleLinks(data.links).length,
      support: { live: Boolean(data.support), emoji: data.support?.unit_emoji, wallCount: data.support?.recent.length ?? 0 },
      members: {
        enabled: Boolean(data.members_enabled),
        tiersCount: data.tiers?.length ?? 0,
        isMember: Boolean(data.membership),
        returning: Boolean(searchParams.get('membership')),
      },
    });
    const displayName = data.display_name?.trim() || `@${data.handle}`;
    const showPosts = sections.tabs.includes('posts') && data.grid;

    const editing = mode === 'owner';

    return (
      <PublicProfile
        key={data.handle}
        profile={data}
        token={token}
        preview={mode === 'preview'}
        promptVerify={editing}
        edit={
          editing
            ? {
                name: <NameEdit />,
                handle: <HandleEdit />,
                bio: <BioEdit />,
                details: <DetailsEdit joined={yearFrom(data.created_at)} />,
                socials: <SocialsEdit />,
                avatar: <AvatarEdit />,
                cover: <CoverEdit />,
              }
            : undefined
        }
        links={editing ? <OwnerLinks /> : undefined}
        tabs={sections.tabs}
        defaultTab={sections.defaultTab}
        supportLabel={sections.heroSupport}
        joinLabel={sections.heroJoin}
        showBar={sections.showBar}
        openOnLoad={searchParams.has('shop') || searchParams.has('item') ? 'shop' : searchParams.get('membership') ? 'members' : searchParams.get('support') ? 'support' : null}
        shop={editing ? <ShopEditor /> : <Storefront items={data.shop ?? []} owner={isOwner} token={token} gate={withAccount} />}
        exclusives={
          <Exclusives
            key={paymentRevision}
            handle={data.handle}
            token={token}
            count={data.exclusives_count ?? 0}
            editing={editing}
            join={data.members_live && !data.membership ? (data.tiers?.length ? 'members' : 'support') : undefined}
          />
        }
        extraActions={isOwner ? undefined : <ProfileMoreMenu handle={data.handle} />}
        follow={
          !isOwner ? (
            <FollowButton following={follow.following} onToggle={follow.toggle} />
          ) : previewing ? (
            // What visitors see; the owner can't follow their own page.
            <FollowButton following={false} onToggle={() => toast('Visitors see Follow here. You can’t follow your own page.')} />
          ) : undefined
        }
        followersCount={
          !isOwner ? follow.count : previewing && data.show_followers === false ? null : data.followers_count
        }
        onFollowersClick={editing ? () => setFollowersOpen(true) : undefined}
        posts={
          showPosts && data.grid ? (
            editing ? (
              <OwnerPosts handle={data.handle} first={data.grid} />
            ) : (
              <PostsSection handle={data.handle} first={data.grid} token={token} />
            )
          ) : undefined
        }
        highlights={
          // Above the tabs. The owner always gets the row ("+ New" starts it);
          // visitors only when there are highlights, else the calm divider.
          showPosts && data.grid ? (
            editing ? (
              <OwnerHighlights handle={data.handle} highlights={data.highlights ?? []} onOpenHighlight={openHighlight} />
            ) : data.highlights?.length ? (
              <HighlightsRow handle={data.handle} highlights={data.highlights} token={token} onOpenHighlight={openHighlight} />
            ) : undefined
          ) : undefined
        }
        postsCount={showPosts ? data.posts_count : undefined}
        support={
          editing && sections.support ? (
            <OwnerSupport displayName={displayName} />
          ) : sections.support === 'card' && data.support ? (
            <SupportCard
              handle={data.handle}
              displayName={displayName}
              support={data.support}
              placement="column"
              onConfirmed={onConfirmed}
              ownerView={isOwner}
              monthly={data.members_enabled && data.members_live && !data.membership ? supportMonthly : undefined}
            />
          ) : sections.support === 'placeholder' ? (
            <SupportPlaceholder
              body={data.is_public === false ? 'Your page is private, so the Support card stays hidden until you open it to visitors.' : undefined}
            />
          ) : undefined
        }
        members={
          editing && sections.members ? (
            <OwnerTiers />
          ) : sections.members === 'tiers' && data.tiers ? (
            <MembersSection
              handle={data.handle}
              tiers={data.tiers}
              membership={data.membership ?? null}
              live={Boolean(data.members_live)}
              token={token}
              onJoin={joinTier}
              onConfirmed={onConfirmed}
              ownerView={isOwner}
            />
          ) : sections.members === 'owner-empty' ? (
            <MembershipPlaceholder
              action={
                <RouterLink to={MEMBERS_ROUTE} className="tlp-chip tlp-chip--accent tlp-tier-join">
                  Make a tier
                </RouterLink>
              }
            />
          ) : undefined
        }
        wall={
          sections.wall && data.support ? (
            <SupporterComments
              key={data.support.supporters_count}
              hidePrompt={isOwner}
              handle={data.handle}
              support={data.support}
              owner={{
                label: `@${data.handle}`,
                name: data.display_name?.trim() || data.handle,
                avatarUrl: data.avatar_url,
                verified: Boolean(data.verified),
                officialOrganization: data.official_organization,
              }}
            />
          ) : undefined
        }
      />
    );
  };

  // Seamless brand splash while the profile loads (Instagram-style centered mark).
  if (state.status === 'loading') {
    return (
      <div className="tlp tlp-splash">
        <div className="tlp-splash-mark">
          <ThinlyLogo height={64} />
        </div>
      </div>
    );
  }

  const signupPath = pageData ? `${REGISTER_ROUTE}?ref=${encodeURIComponent(pageData.handle.toLowerCase())}` : REGISTER_ROUTE;
  const page = (
    <div className={ownerPayload && !previewing ? 'tlp tlp-page tlp-owner-page' : 'tlp tlp-page'}>
      {/* Opened inside a messenger's or social app's own browser: the way out. */}
      <InAppNotice />
      {ownerPayload ? (
        <>
          <OwnerBar onOpenSettings={() => setSettingsOpen(true)} />
          <PageSettingsDrawer
            open={settingsOpen}
            onClose={() => setSettingsOpen(false)}
            onReviewHeld={() => {
              // One panel at a time.
              setSettingsOpen(false);
              setHeldSheet({ open: true, post: null });
            }}
          />
        </>
      ) : (
        <header className="tlp-topbar">
          <RouterLink to={DASHBOARD_ROUTE} className="tlp-wordmark" aria-label="thin.ly home">
            <ThinlyLogo height={30} />
          </RouterLink>
          <div className="tlp-topbar-actions">
            <SearchButton tone="light" showLabel />
            {loggedIn ? (
              <>
                <NotificationsBell token={token} tone="light" />
                <RouterLink to={isFan ? FAN_HOME_ROUTE : DASHBOARD_ROUTE} className="tlp-link-muted">
                  {isFan ? 'Following' : 'Your page'}
                </RouterLink>
              </>
            ) : (
              <>
                <button type="button" className="tlp-link-muted" onClick={signIn}>
                  Sign in
                </button>
                <RouterLink to={signupPath} className="tlp-btn tlp-btn--accent tlp-topbar-join">
                  <span className="tlp-join-long">Create your page</span>
                  <span className="tlp-join-short">Sign up</span>
                </RouterLink>
              </>
            )}
          </div>
        </header>
      )}
      <FanSignInSheet
        open={signingIn}
        onClose={closeSignIn}
        why={signInWhy}
        handle={handle}
        onSignedIn={(_user, jwt) => signedIn(jwt)}
      />

      <main className="tlp-body">
        {state.status === 'not_found' && (
          <div className="tlp-notfound">
            <div className="tlp-notfound-handle">@{handle}</div>
            <p style={{ color: 'var(--ink-3)' }}>This profile hasn’t been created yet.</p>
            <RouterLink to={REGISTER_ROUTE} className="tlp-btn tlp-btn--accent">
              Claim your handle
            </RouterLink>
          </div>
        )}

        {state.status === 'error' && (
          <div className="tlp-empty">Couldn’t load this profile. Please try again.</div>
        )}

        {state.status === 'ready' &&
          (isPrivateProfile(state.data) ? <PrivateProfileCard name={state.data.display_name} /> : renderPage(state.data))}
      </main>

      {code && pageData?.posts_enabled && unlock === 'success' && (
        <PostMembershipReturn
          handle={pageData.handle}
          token={token}
          sessionId={searchParams.get('session_id')}
          onSignIn={signIn}
          onConfirmed={unlockConfirmed}
          onClose={closePost}
        />
      )}
      {code && unlock !== 'success' && state.status === 'ready' && !isPrivateProfile(state.data) && state.data.posts_enabled && (
        <PostViewer
          key={sequence ? `h:${sequence[0]}` : 'grid'}
          handle={state.data.handle}
          code={code}
          sequence={sequence}
          token={token}
          support={state.data.support ?? null}
          onNavigate={openPost}
          onClose={closePost}
          onSignIn={signIn}
          ownerView={state.data.is_owner === true}
          ownerActions={ownerPayload && !previewing ? (post) => <EditPostButton code={post.code} /> : undefined}
          accent={state.data.accent}
          requireAccount={requireAccount}
          follow={state.data.is_owner === true ? undefined : { following: follow.following, toggle: follow.toggle }}
          focusComment={focusComment}
          onReviewHeld={ownerPayload && !previewing ? (post) => setHeldSheet({ open: true, post }) : undefined}
        />
      )}

      {ownerPayload && token && (
        <>
          <FollowersSheet
            open={followersOpen}
            onClose={() => setFollowersOpen(false)}
            token={token}
            accent={ownerPayload.accent}
          />
          <HeldCommentsSheet
            open={heldSheet.open}
            post={heldSheet.post}
            onClose={() => setHeldSheet({ open: false, post: null })}
            token={token}
            handle={ownerPayload.handle}
            accent={ownerPayload.accent}
            onChanged={() =>
              updatePayload((page) => ({ ...page, held_comments_count: Math.max(0, (page.held_comments_count ?? 1) - 1) }))
            }
          />
        </>
      )}
      <ToastHost />

      <footer className="tlp-footer">
        <div className="tlp-footer-min">
          {/* Made with thin.ly (CREATOR_PAGES.md, phase 2). Carries this
              creator's invite code: a visitor who signs up here and later pays
              earns them both $10 ("Give $10, get $10"). */}
          <MadeWithThinly to={signupPath} />
        </div>
      </footer>
    </div>
  );

  const profile = <PageReactions.Provider value={reactions}>{page}</PageReactions.Provider>;

  // The owner's page carries their tools (save status, preview, settings).
  return ownerPayload && token ? (
    <OwnerPageProvider token={token} payload={ownerPayload} updatePayload={updatePayload}>
      {profile}
    </OwnerPageProvider>
  ) : (
    profile
  );
}
