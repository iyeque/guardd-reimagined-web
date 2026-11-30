import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { Suspense, lazy, useEffect } from "react";
import { Analytics } from "@vercel/analytics/react";
import { Shield } from "lucide-react";
import { ProfileProvider } from "@/context/ProfileContext";
import { WellnessProvider } from "@/context/WellnessContext";
import { ParentPinProvider } from "@/context/ParentPinContext";
import { COOKIE_CONSENT_KEY } from "@/lib/profiles";
import { startDesktopEnforcement } from "@/lib/desktop-enforcement";
import { DesktopApp } from "@/components/DesktopApp";
import { isDesktop } from "@/components/DesktopPairing";
import { ROUTE_META, SITE_ORIGIN } from "@shared/route-meta";
import InstallPrompt from "@/components/InstallPrompt";

function GlobalScrollHandler() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) { window.scrollTo(0, 0); }
    else {
      const id = hash.replace("#", "");
      const el = document.getElementById(id);
      if (el) { el.scrollIntoView({ behavior: "smooth" }); }
      else { setTimeout(() => { const e = document.getElementById(id); if (e) e.scrollIntoView({ behavior: "smooth" }); }, 300); }
    }
  }, [pathname, hash]);
  return null;
}

// Per-route canonical + og:url. Metadata lives in shared/route-meta.ts so the
// prerendered HTML and the router-driven tags can never disagree.
function CanonicalTag() {
  const { pathname } = useLocation();
  useEffect(() => {
    const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : "/";
    const url = SITE_ORIGIN + path;
    let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "canonical";
      document.head.appendChild(link);
    }
    link.href = url;
    let og = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (!og) {
      og = document.createElement("meta");
      og.setAttribute("property", "og:url");
      document.head.appendChild(og);
    }
    og.content = url;

    // Per-route title + description
    const meta = ROUTE_META[path] || ROUTE_META["/"];
    document.title = meta.title;
    let desc = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!desc) {
      desc = document.createElement("meta");
      desc.name = "description";
      document.head.appendChild(desc);
    }
    desc.content = meta.description;
    let ogTitle = document.querySelector<HTMLMetaElement>('meta[property="og:title"]');
    if (!ogTitle) { ogTitle = document.createElement("meta"); ogTitle.setAttribute("property", "og:title"); document.head.appendChild(ogTitle); }
    ogTitle.content = meta.title;
    let ogDesc = document.querySelector<HTMLMetaElement>('meta[property="og:description"]');
    if (!ogDesc) { ogDesc = document.createElement("meta"); ogDesc.setAttribute("property", "og:description"); document.head.appendChild(ogDesc); }
    ogDesc.content = meta.description;
  }, [pathname]);
  return null;
}

const Index = lazy(() => import("./pages/Index"));
const Workshop = lazy(() => import("./pages/Workshop"));
const Workshops = lazy(() => import("./pages/Workshops").then(m => ({ default: m.Workshops })));
const WorkshopDetail = lazy(() => import("./pages/WorkshopDetail").then(m => ({ default: m.WorkshopDetail })));
const Course = lazy(() => import("./pages/Course").then(m => ({ default: m.Course })));
const ScreenTimeManagement = lazy(() => import("./pages/ScreenTimeManagement"));
const FamilyDigitalAgreements = lazy(() => import("./pages/FamilyDigitalAgreements"));
const FamilyCommitments = lazy(() => import("./pages/FamilyCommitments"));
const EducationalGames = lazy(() => import("./pages/EducationalGames"));
const EducationalBlog = lazy(() => import("./pages/EducationalBlog"));
const VideoResources = lazy(() => import("./pages/VideoResources"));
const CommunitySupport = lazy(() => import("./pages/CommunitySupport"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Layout = lazy(() => import("./components/Layout"));
const Admin = lazy(() => import("./pages/Admin"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const TermsOfService = lazy(() => import("./pages/TermsOfService"));
const CookiePolicy = lazy(() => import("./pages/CookiePolicy"));
const ProfileTransfer = lazy(() => import("./pages/ProfileTransfer"));
const DesktopEarlyAccess = lazy(() => import("./pages/DesktopEarlyAccess"));

const queryClient = new QueryClient();

const App = () => {
  useEffect(() => {
    const cleanup = startDesktopEnforcement();
    return cleanup;
  }, []);

  // Desktop app: focused native UI instead of full website
  if (isDesktop()) {
    // ProfileProvider must be the OUTERMOST provider here: WellnessProvider
    // calls useProfileId() -> useProfile(), which throws if no ProfileProvider
    // is above it. Rendering WellnessProvider outside it crashed every launch
    // and surfaced the ErrorBoundary "Something went wrong" dialog.
    return (
      <ProfileProvider>
        <ParentPinProvider>
          <WellnessProvider>
            <QueryClientProvider client={queryClient}>
              <TooltipProvider>
                <Toaster />
                <Sonner />
                <DesktopApp />
              </TooltipProvider>
            </QueryClientProvider>
          </WellnessProvider>
        </ParentPinProvider>
      </ProfileProvider>
    );
  }

  return (
  <ProfileProvider>
    <ParentPinProvider>
    <WellnessProvider>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <GlobalScrollHandler />
          <CanonicalTag />
          <InstallPrompt />
          <Suspense fallback={<div className="min-h-screen flex items-center justify-center font-black uppercase tracking-tighter text-2xl animate-pulse">Loading Platform...</div>}>
            <Routes>
              <Route element={<Layout />}>
                <Route path="/" element={<Index />} />
                <Route path="/workshop" element={<Workshop />} />
                <Route path="/workshops" element={<Workshops />} />
                <Route path="/workshop/:workshopId" element={<WorkshopDetail />} />
                <Route path="/course" element={<Course />} />
                <Route path="/screen-time" element={<ScreenTimeManagement />} />
                <Route path="/screen-time-management" element={<Navigate to="/screen-time" replace />} />
                <Route path="/family-agreements" element={<FamilyDigitalAgreements />} />
                <Route path="/family-digital-agreements" element={<Navigate to="/family-agreements" replace />} />
                <Route path="/family-commitments" element={<FamilyCommitments />} />
                <Route path="/desktop" element={<DesktopEarlyAccess />} />
                <Route path="/games" element={<EducationalGames />} />
                <Route path="/blog" element={<EducationalBlog />} />
                <Route path="/videos" element={<VideoResources />} />
                <Route path="/community" element={<CommunitySupport />} />
                <Route path="/admin" element={<Admin />} />
                <Route path="/privacy-policy" element={<PrivacyPolicy />} />
                <Route path="/privacy" element={<Navigate to="/privacy-policy" replace />} />
                <Route path="/terms-of-service" element={<TermsOfService />} />
                <Route path="/terms" element={<Navigate to="/terms-of-service" replace />} />
                <Route path="/cookie-policy" element={<CookiePolicy />} />
                <Route path="/transfer" element={<ProfileTransfer />} />
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
            </Suspense>
          </BrowserRouter>
          <Analytics beforeSend={(event) => {
            if (typeof window !== "undefined" && localStorage.getItem(COOKIE_CONSENT_KEY) !== "accept") { return null; }
            return event;
          }} />
        </TooltipProvider>
      </QueryClientProvider>
    </WellnessProvider>
    </ParentPinProvider>
    </ProfileProvider>
  );
};

export default App;
