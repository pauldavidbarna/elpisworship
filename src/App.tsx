import { useEffect, useState, lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import "@/i18n";
import { loadFromSupabase } from "@/lib/supabase";
import { markResourcesLoaded, saveResourcesData } from "@/lib/resourcesData";
import { ThemeProvider } from "@/contexts/ThemeContext";
import SplashScreen from "@/components/SplashScreen";
import CookieBanner from "@/components/CookieBanner";
import JsonLd from "@/components/JsonLd";
import { prefetchApi } from "@/lib/apiCache";
import { SmoothScroll, useLenis } from "@/components/motion";

// "Add to Home Screen" saves the page you're on: the manifest is generated for the current
// address (see api/manifest.ts), and the admin and door check-in get their own app name.
function AppManifest() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    const title = pathname.startsWith('/admin/check-in') ? 'Check-in' : pathname.startsWith('/admin') ? 'Elpis Admin' : 'Elpis Worship';
    const href = `/api/manifest?path=${encodeURIComponent(pathname + search)}`;
    const old = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (old?.getAttribute('href') !== href) {
      // A fresh element, not a changed href, so browsers that cache the first manifest re-read it.
      const link = document.createElement('link');
      link.rel = 'manifest';
      link.href = href;
      old?.remove();
      document.head.appendChild(link);
    }
    document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute('content', title);
  }, [pathname, search]);
  return null;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  const lenis = useLenis();
  useEffect(() => {
    window.scrollTo(0, 0);
    lenis?.scrollTo(0, { immediate: true });
  }, [pathname, lenis]);

  // A link to the page you're already on (e.g. "Donate" in the footer while on /donate)
  // changes nothing, so it felt broken. Take the visitor back to the top instead.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.origin !== window.location.origin) return;
      if (a.pathname !== window.location.pathname || a.hash) return;
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (lenis) lenis.scrollTo(0, { immediate: reduce });
      else window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [lenis]);
  return null;
}

const Index = lazy(() => import("./pages/Index"));
const About = lazy(() => import("./pages/About"));
const ElpisPlay = lazy(() => import("./pages/ElpisPlay"));
const Donate = lazy(() => import("./pages/Donate"));
const Shop = lazy(() => import("./pages/Shop"));
const Contact = lazy(() => import("./pages/Contact"));
const Resources = lazy(() => import("./pages/Resources"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Admin = lazy(() => import("./pages/Admin"));
const Lyrics = lazy(() => import("./pages/Lyrics"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const Tickets = lazy(() => import("./pages/Tickets"));
const Ticket = lazy(() => import("./pages/Ticket"));
const CheckIn = lazy(() => import("./pages/CheckIn"));
const queryClient = new QueryClient();

const suspenseFallback = (
  <div className="min-h-screen flex items-center justify-center bg-background">
    <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
  </div>
);

function AnimatedRoutes() {
  const location = useLocation();
  return (
    <AnimatePresence>
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.15 }}
      >
        <Suspense fallback={suspenseFallback}>
          <Routes location={location}>
            <Route path="/" element={<Index />} />
            <Route path="/about" element={<About />} />
            <Route path="/play" element={<ElpisPlay />} />
            <Route path="/donate" element={<Donate />} />
            <Route path="/shop" element={<Shop />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/lyrics" element={<Lyrics />} />
            <Route path="/resources" element={<Resources />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/admin/check-in" element={<CheckIn />} />
            <Route path="/tickets" element={<Tickets />} />
            <Route path="/ticket/:token" element={<Ticket />} />
            <Route path="/privacy" element={<PrivacyPolicy />} />            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </motion.div>
    </AnimatePresence>
  );
}

const App = () => {
  const [splashDone, setSplashDone] = useState(() => {
    if (sessionStorage.getItem('splash-shown')) return true;
    sessionStorage.setItem('splash-shown', '1');
    return false;
  });
  // Was the splash already skipped this session? Then Supabase data from that
  // earlier load is already in place, so there's nothing to wait for now.
  const [dataReady, setDataReady] = useState(splashDone);

  useEffect(() => {
    // Apply Supabase data whenever it arrives, even if that's after the splash gave up.
    const remote = loadFromSupabase()
      .then((data) => {
        if (data && Object.keys(data).length > 0) {
          saveResourcesData(data);
        }
      })
      .catch((err) => console.error('loadFromSupabase failed', err))
      .finally(markResourcesLoaded);
    // Don't let a hung/slow Supabase request block the app forever.
    const timeout = new Promise<void>((resolve) => setTimeout(resolve, 4000));
    Promise.race([remote, timeout]).finally(() => setDataReady(true));

    // Prefetch API data before the user navigates to those pages
    prefetchApi('/api/youtube-playlist');
    prefetchApi('/api/instagram-feed');
  }, []);

  if (!splashDone) {
    return (
      <ThemeProvider>
        <SplashScreen onDone={() => setSplashDone(true)} ready={dataReady} />
      </ThemeProvider>
    );
  }

  return (
  <ThemeProvider>
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <JsonLd />
      <BrowserRouter>
        <MotionConfig reducedMotion="user">
          <SmoothScroll>
            <ScrollToTop />
            <AppManifest />
            <AnimatedRoutes />
            <CookieBanner />
          </SmoothScroll>
        </MotionConfig>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
  </ThemeProvider>
  );
};

export default App;
