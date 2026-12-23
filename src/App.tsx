import { useCookies } from "react-cookie";
import { Navigate, Route, BrowserRouter as Router, Routes, useLocation } from "react-router-dom";
import { claimedHandle } from "./utils/handles";
import ProtectedRoute from "./components/ProtectedRoute";
import PublicProfilePage from "./pages/PublicProfilePage";
import { ThemeProvider } from "./context/ThemeContext";
import { NotificationProvider } from "./Notifications";
import AboutPage from "./pages/AboutPage";
import AnalyticsPage from "./pages/Analytics";
import ContactPage from "./pages/ContactPage";
import CreatePage from "./pages/CreatePage";
import DashboardPage from "./pages/Dashboard";
import DevelopersPage from "./pages/DevelopersPage";
import EarningsPage from "./pages/EarningsPage";
import MembersPage from "./pages/MembersPage";
import FeaturesPage from "./pages/FeaturesPage";
import HomePage from "./pages/HomePage";
import CookiesPage from "./pages/legal/CookiesPage";
import PrivacyPage from "./pages/legal/PrivacyPage";
import TermsPage from "./pages/legal/TermsPage";
import UserPolicyPage from "./pages/legal/UserPolicyPage";
import LoginPage from "./pages/LoginPage";
import SinglePage from "./pages/Page";
import PagesPage from "./pages/Pages";
import PagesMockup from "./pages/PagesMockup";
import PixelsPage from "./pages/PixelsPage";
import CustomDomainPage from "./pages/CustomDomainPage";
import PageEditorMockup from "./pages/PageEditorMockup";
import ProfilePage from "./pages/ProfilePage";
import RegisterPage from "./pages/RegisterPage";
import ResourcesPage from "./pages/ResourcesPage";
import BillingPage from "./pages/BillingPage";
import PasswordResetPage from "./pages/PasswordResetPage";
import SalesCockpitPage from "./pages/SalesCockpitPage";
import StatsPage from "./pages/Stats";

import CampaignCommandPage from "./pages/CampaignCommandPage";
import CampaignLaunchPage from "./pages/CampaignLaunchPage";
import CampaignsHubPage from "./pages/CampaignsHubPage";
import CampaignsPage from "./pages/CampaignsPage";
import LinksPage from "./pages/LinksPage";
import PlansPage from "./pages/Plans";
import AdminPageSpeedPage from "./pages/AdminPageSpeedPage";
import AdminReportsPage from "./pages/AdminReportsPage";
import AdminBrandClaimsPage from "./pages/AdminBrandClaimsPage";
import BrandClaimsPage from "./pages/BrandClaimsPage";
import ComposerPage from "./pages/ComposerPage";
import PostCalendarPage from "./pages/PostCalendarPage";
import MyPageRedirect from "./pages/MyPageRedirect";
import FanHomePage from "./pages/FanHomePage";
import SignInLinkPage from "./pages/SignInLinkPage";
import SearchPage from "./pages/SearchPage";
import TagPage from "./pages/TagPage";
import {
  ABOUT_ROUTE,
  SEARCH_ROUTE,
  TAG_PATTERN,
  TAG_POST_PATTERN,
  ADMIN_REPORTS_ROUTE,
  ADMIN_BRAND_CLAIMS_ROUTE,
  BRAND_CLAIMS_ROUTE,
  brandAuthPath,
  ADMIN_PAGE_SPEED_ROUTE,
  POSTS_ROUTE,
  POST_NEW_ROUTE,
  POSTS_CALENDAR_ROUTE,
  PROFILE_POST_PATTERN,
  ANALYTICS_ROUTE,
  FAN_HOME_ROUTE,
  SIGN_IN_LINK_ROUTE,
  BILLING_ROUTE,
  CAMPAIGN_NEW_ROUTE,
  CAMPAIGNS_HUB_ROUTE,
  LINK_GROUPS_ROUTE,
  LEGACY_LINK_GROUPS_ROUTE,
  LEGACY_LINKS_ROUTE,
  CONTACT_ROUTE,
  COOKIES_ROUTE,
  CREATE_PAGES_ROUTE,
  DASHBOARD_ROUTE,
  DEVELOPERS_ROUTE,
  EARNINGS_ROUTE,
  MEMBERS_ROUTE,
  FEATURES_ROUTE,
  FORGOT_PASSWORD_ROUTE,
  LINKS_ROUTE,
  LOGIN_ROUTE,
  PAGES_ROUTE,
  PIXELS_ROUTE,
  CUSTOM_DOMAIN_ROUTE,
  PLANS_ROUTE,
  PRIVACY_ROUTE,
  PROFILE_HANDLE_PATTERN,
  PROFILE_ROUTE,
  REGISTER_ROUTE,
  RESET_PASSWORD_ROUTE,
  RESOURCES_ROUTE,
  SALES_ROUTE,
  SETTINGS_ROUTE,
  STATISTICS_ROUTE,
  STATS_ROUTE,
  TERMS_ROUTE,
  USER_POLICY_ROUTE,
} from "./routes";

// A page that moved: keep whatever followed the old address (?lookup=…,
// ?state=…, #…) so deep links from bookmarks and old shares still land.
function MovedTo({ pathname }: { pathname: string }) {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname, search, hash }} replace />;
}

// Keep the requested brand through sign-in without accepting arbitrary redirect URLs.
function BrandClaimsRoute() {
  const [cookies] = useCookies(["token"]);
  const { search } = useLocation();
  if (!cookies.token) return <Navigate to={brandAuthPath(LOGIN_ROUTE, claimedHandle(search))} replace />;
  return <ProtectedRoute><BrandClaimsPage /></ProtectedRoute>;
}

export const App = () => {
  return (
    <ThemeProvider>
      <NotificationProvider>
        <Router>
          <Routes>
              {/* Public @handle profile (serves owner editor + public view) */}
              <Route path={PROFILE_HANDLE_PATTERN} element={<PublicProfilePage />}></Route>
              {/* Finding creators and #tags (CREATOR_PAGES.md, Phase 6), for everyone. */}
              <Route path={SEARCH_ROUTE} element={<SearchPage />} />
              {/* A post opened from a tag's page renders the same page, so the
                  grid stays underneath and ←/→ step through the tag's posts. */}
              <Route path={TAG_PATTERN} element={<TagPage />} />
              <Route path={TAG_POST_PATTERN} element={<TagPage />} />
              {/* Public routes */}
              <Route path={FEATURES_ROUTE} element={<FeaturesPage />}></Route>
              <Route path={PLANS_ROUTE} element={<PlansPage />}></Route>
              <Route path={RESOURCES_ROUTE} element={<ResourcesPage />}></Route>
              <Route path={ABOUT_ROUTE} element={<AboutPage />}></Route>
              <Route path={CONTACT_ROUTE} element={<ContactPage />}></Route>
              <Route path={REGISTER_ROUTE} element={<RegisterPage />}></Route>
              <Route path={LOGIN_ROUTE} element={<LoginPage />}></Route>
              <Route path={FORGOT_PASSWORD_ROUTE} element={<PasswordResetPage />}></Route>
              <Route path={RESET_PASSWORD_ROUTE} element={<PasswordResetPage />}></Route>

              {/* Legal routes */}
              <Route path={TERMS_ROUTE} element={<TermsPage />}></Route>
              <Route path={PRIVACY_ROUTE} element={<PrivacyPage />}></Route>
              <Route path={COOKIES_ROUTE} element={<CookiesPage />}></Route>
              <Route
                path={USER_POLICY_ROUTE}
                element={<UserPolicyPage />}
              ></Route>

              {/* Protected routes */}
              {/* The old settings page held only a Billing tile; billing emails still link here. */}
              <Route path={SETTINGS_ROUTE} element={<MovedTo pathname={BILLING_ROUTE} />} />
              <Route path={BRAND_CLAIMS_ROUTE} element={<BrandClaimsRoute />} />
              <Route
                path={BILLING_ROUTE}
                element={
                  <ProtectedRoute>
                    <BillingPage />
                  </ProtectedRoute>
                }
              />
              {/* Home is the creator's own page (2026-12-21): signing in lands
                  there. What Home used to show is Statistics, one click away. */}
              <Route
                path={DASHBOARD_ROUTE}
                element={
                  <ProtectedRoute>
                    <MyPageRedirect />
                  </ProtectedRoute>
                }
              />
              <Route
                path={STATISTICS_ROUTE}
                element={
                  <ProtectedRoute>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path={PAGES_ROUTE}
                element={
                  <ProtectedRoute>
                    <PagesPage />
                  </ProtectedRoute>
                }
              ></Route>
              <Route
                path={`${PAGES_ROUTE}/:lookup_code`}
                element={
                  <ProtectedRoute>
                    <SinglePage />
                  </ProtectedRoute>
                }
              ></Route>
              <Route
                path="/pages-mockup"
                element={
                  <ProtectedRoute>
                    <PagesMockup />
                  </ProtectedRoute>
                }
              ></Route>
              <Route
                path="/pages-mockup/edit"
                element={
                  <ProtectedRoute>
                    <PageEditorMockup />
                  </ProtectedRoute>
                }
              ></Route>
              <Route
                path={CREATE_PAGES_ROUTE}
                element={
                  <ProtectedRoute>
                    <CreatePage />
                  </ProtectedRoute>
                }
              ></Route>
              <Route
                path={ANALYTICS_ROUTE}
                element={
                  <ProtectedRoute>
                    <AnalyticsPage />
                  </ProtectedRoute>
                }
              ></Route>
              <Route
                path={PLANS_ROUTE}
                element={
                  <ProtectedRoute>
                    <PlansPage />
                  </ProtectedRoute>
                }
              ></Route>
              <Route
                path={PROFILE_ROUTE}
                element={
                  <ProtectedRoute>
                    <ProfilePage />
                  </ProtectedRoute>
                }
              ></Route>
              <Route
                path={STATS_ROUTE}
                element={
                  <ProtectedRoute>
                    <StatsPage />
                  </ProtectedRoute>
                }
              ></Route>
              <Route
                path={LINKS_ROUTE}
                element={
                  <ProtectedRoute>
                    <LinksPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path={LINK_GROUPS_ROUTE}
                element={
                  <ProtectedRoute>
                    <CampaignsPage />
                  </ProtectedRoute>
                }
              />
              {/* The old addresses of the two pages above. */}
              <Route path={LEGACY_LINKS_ROUTE} element={<MovedTo pathname={LINKS_ROUTE} />} />
              <Route path={LEGACY_LINK_GROUPS_ROUTE} element={<MovedTo pathname={LINK_GROUPS_ROUTE} />} />
              {/* Guided campaigns. "new" is declared before ":id" for clarity;
                  React Router ranks the static segment higher either way. */}
              <Route
                path={CAMPAIGNS_HUB_ROUTE}
                element={
                  <ProtectedRoute>
                    <CampaignsHubPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path={CAMPAIGN_NEW_ROUTE}
                element={
                  <ProtectedRoute>
                    <CampaignLaunchPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path={`${CAMPAIGNS_HUB_ROUTE}/:id`}
                element={
                  <ProtectedRoute>
                    <CampaignCommandPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path={PIXELS_ROUTE}
                element={
                  <ProtectedRoute>
                    <PixelsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path={CUSTOM_DOMAIN_ROUTE}
                element={
                  <ProtectedRoute>
                    <CustomDomainPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path={EARNINGS_ROUTE}
                element={
                  <ProtectedRoute>
                    <EarningsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path={MEMBERS_ROUTE}
                element={
                  <ProtectedRoute>
                    <MembersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path={DEVELOPERS_ROUTE}
                element={
                  <ProtectedRoute>
                    <DevelopersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path={SALES_ROUTE}
                element={
                  <ProtectedRoute allowedRoles={["admin", "sales"]}>
                    <SalesCockpitPage />
                  </ProtectedRoute>
                }
              />
              {/* Creator pages, phase 1 (CREATOR_PAGES.md). */}
              <Route path={SIGN_IN_LINK_ROUTE} element={<SignInLinkPage />} />
              <Route
                path={FAN_HOME_ROUTE}
                element={
                  <ProtectedRoute allowFans>
                    <FanHomePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path={ADMIN_BRAND_CLAIMS_ROUTE}
                element={
                  <ProtectedRoute allowedRoles={["admin"]}>
                    <AdminBrandClaimsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path={ADMIN_REPORTS_ROUTE}
                element={
                  <ProtectedRoute allowedRoles={["admin"]}>
                    <AdminReportsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path={ADMIN_PAGE_SPEED_ROUTE}
                element={
                  <ProtectedRoute allowedRoles={["admin"]}>
                    <AdminPageSpeedPage />
                  </ProtectedRoute>
                }
              />
              {/* Creator pages, phase 2: posts. The post route renders the
                  same page component as /:handle, so opening a post keeps
                  the page underneath instead of reloading it. */}
              <Route path={PROFILE_POST_PATTERN} element={<PublicProfilePage />} />
              {/* The old "Your page" screen: posts are managed on the page now. */}
              <Route
                path={POSTS_ROUTE}
                element={
                  <ProtectedRoute>
                    <MyPageRedirect />
                  </ProtectedRoute>
                }
              />
              <Route
                path={POST_NEW_ROUTE}
                element={
                  <ProtectedRoute>
                    <ComposerPage />
                  </ProtectedRoute>
                }
              />
              {/* Phase 6: what went out and what's coming, by day. */}
              <Route
                path={POSTS_CALENDAR_ROUTE}
                element={
                  <ProtectedRoute>
                    <PostCalendarPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/posts/:id/edit"
                element={
                  <ProtectedRoute>
                    <ComposerPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/landing" element={<HomePage />}></Route>
              <Route path="*" element={<HomePage />}></Route>
            </Routes>
          </Router>
      </NotificationProvider>
    </ThemeProvider>
  );
};

export default App;
