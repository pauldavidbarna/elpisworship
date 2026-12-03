import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Instagram } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Layout } from '@/components/layout';
import { EventList } from '@/components/EventRow';
import { VideoCard } from '@/components/VideoCard';
import { newestFirst, type YTVideo } from '@/lib/videos';
import heroImage from '@/assets/hero-worship.jpg';

import { isUpcomingEvent } from '@/lib/resourcesData';
import { useResourcesData } from '@/hooks/useResourcesData';
import { usePageMeta } from '@/hooks/usePageMeta';
import { fetchCached } from '@/lib/apiCache';
import { ClipReveal, PopIn, RevealText } from '@/components/motion';
import { OUTLINE_FILL } from '@/lib/motion';

interface IGPost {
  id: string;
  postId: string;
  imageUrl: string;
  permalink: string;
}

// Rotation across refreshes: remember (in this browser) which photos were already shown and
// pick from the unseen ones first; once every photo has had its turn, start a new round.
const IG_SEEN_KEY = 'elpis-ig-seen';
function rotateInstagram(all: IGPost[], count: number): IGPost[] {
  let seen = new Set<string>();
  try { seen = new Set(JSON.parse(localStorage.getItem(IG_SEEN_KEY) ?? '[]')); } catch { /* storage blocked: plain random */ }
  const unseen = all.filter((p) => !seen.has(p.id));
  let picked: IGPost[];
  if (unseen.length >= count) {
    picked = pickInstagram(unseen, count);
  } else {
    // End of a round: show the last unseen photos, top up from the rest, start a new round.
    const unseenIds = new Set(unseen.map((p) => p.id));
    picked = [...unseen, ...pickInstagram(all.filter((p) => !unseenIds.has(p.id)), count - unseen.length)];
    seen = new Set();
  }
  try {
    const ids = new Set(all.map((p) => p.id));
    // Keep only ids still in the feed so the list doesn't grow forever.
    localStorage.setItem(IG_SEEN_KEY, JSON.stringify([...seen, ...picked.map((p) => p.id)].filter((id) => ids.has(id))));
  } catch { /* ignore */ }
  return picked;
}

// Pick `count` photos at random, spread across posts: shuffle each post's photos, then take
// one from each post in turn, so ten picks never all come from the same carousel.
function pickInstagram(all: IGPost[], count: number): IGPost[] {
  const shuffle = <T,>(a: T[]) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
  const byPost = new Map<string, IGPost[]>();
  for (const p of all) byPost.set(p.postId ?? p.id, [...(byPost.get(p.postId ?? p.id) ?? []), p]);
  const queues = shuffle([...byPost.values()].map(shuffle));
  const picked: IGPost[] = [];
  while (picked.length < count && queues.some((q) => q.length)) {
    for (const q of queues) { const next = q.shift(); if (next) picked.push(next); if (picked.length === count) break; }
  }
  return shuffle(picked);
}

const Index = () => {
  const { t } = useTranslation();
  usePageMeta('Home', 'Elpis Worship — worship band dedicated to glorifying God through music.');
  const { events, heroImages } = useResourcesData();
  const upcomingEvents = events.filter((e) => isUpcomingEvent(e)).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const activeHero = heroImages.filter((img) => img.enabled !== false);
  const slides = activeHero.length > 0 ? activeHero : [{ src: heroImage, posY: 50, enabled: true }];

  const [current, setCurrent] = useState(0);
  const [igPosts, setIgPosts] = useState<IGPost[]>([]);
  const [videos, setVideos] = useState<YTVideo[]>([]);
  const navigate = useNavigate();

  // Same cached request the Play page uses, so opening Play afterwards is instant.
  useEffect(() => {
    fetchCached<YTVideo[]>('/api/youtube-playlist').then(setVideos).catch(() => setVideos([]));
  }, []);

  useEffect(() => {
    fetchCached<IGPost[]>('/api/instagram-feed')
      .then((data) => { if (Array.isArray(data)) setIgPosts(rotateInstagram(data, 10)); })
      .catch(() => {});
  }, []);

  // Auto-advance, unless the visitor picked a slide themselves or prefers reduced motion.
  const [pinned, setPinned] = useState(false);
  useEffect(() => {
    if (slides.length <= 1 || pinned) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => setCurrent((c) => (c + 1) % slides.length), 6000);
    return () => clearInterval(timer);
  }, [slides.length, pinned]);

  return (
    <Layout>
      {/* Hero: the photo in an inset rounded frame, headline bottom-left on the site's 1140px edge,
          the same bottom scrim as the image cards. */}
      <section className="px-2 pt-2 sm:px-3 sm:pt-3">
        <div className="relative overflow-hidden rounded-[28px] bg-black h-[calc(100svh-5rem)] md:h-[calc(100svh-6.5rem)] min-h-[560px] max-h-[980px]">
          {slides.map((slide, idx) => (
            <img
              key={idx}
              src={slide.src}
              alt=""
              aria-hidden={idx !== current}
              className="absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 motion-reduce:transition-none"
              style={{ opacity: idx === current ? 1 : 0, objectPosition: `50% ${slide.posY}%` }}
              loading={idx === 0 ? 'eager' : 'lazy'}
              fetchPriority={idx === 0 ? 'high' : 'auto'}
            />
          ))}
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/10" aria-hidden="true" />

          <div className="absolute inset-x-0 bottom-0">
            <div className="container mx-auto px-4 pb-10 md:pb-16 flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
              <div className="max-w-4xl text-white">
                <RevealText
                  as="h1"
                  trigger="mount"
                  text={t('hero.title')}
                  delay={0.15}
                  className="font-display text-[52px] sm:text-[76px] lg:text-[104px] font-bold leading-[0.95] tracking-tight"
                />
                <RevealText
                  as="p"
                  split={false}
                  trigger="mount"
                  text={t('hero.subtitle')}
                  delay={0.3}
                  className="mt-5 text-lg md:text-xl text-white/80 max-w-xl"
                />
                <div className="mt-8 flex flex-wrap gap-3">
                  <PopIn trigger="mount" delay={0.4}>
                    <Button asChild size="lg" className="btn-fill px-7 text-base">
                      <Link to="/about">
                        {t('hero.cta_primary')}
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </Button>
                  </PopIn>
                  <PopIn trigger="mount" delay={0.5}>
                    <Button asChild variant="outline" size="lg" className="px-7 text-base bg-white/10 border-white/40 text-white hover:bg-white hover:text-black hover:border-white">
                      <Link to="/donate">{t('hero.cta_secondary')}</Link>
                    </Button>
                  </PopIn>
                </div>
              </div>

              {slides.length > 1 && (
                <div className="flex gap-2" role="group" aria-label="Slides">
                  {slides.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => { setCurrent(idx); setPinned(true); }}
                      aria-label={`${idx + 1} / ${slides.length}`}
                      aria-current={idx === current}
                      className="group flex h-11 items-center px-1"
                    >
                      <span className={`block h-1.5 w-8 origin-left rounded-full transition-[transform,background-color] duration-300 ease-out ${idx === current ? 'scale-x-100 bg-white' : 'scale-x-50 bg-white/40 group-hover:bg-white/70'}`} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Who We Are Preview */}
      <section className="py-20 md:py-28">
        <div className="container mx-auto px-4 grid gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-16">
          <RevealText as="h2" text={t('home.who_we_are_title')} className="font-display text-[32px] md:text-[44px] font-semibold leading-tight tracking-tight" />
          <div className="md:pt-2">
            <RevealText
              as="p"
              split={false}
              text={t('home.who_we_are_text')}
              delay={0.2}
              className="text-lg md:text-xl text-muted-foreground mb-8 leading-relaxed"
            />
            <PopIn delay={0.3}>
              <Button asChild variant="outline" size="lg" className={OUTLINE_FILL}>
                <Link to="/about">
                  {t('home.read_more')}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </PopIn>
          </div>
        </div>
      </section>

      {/* From Elpis Play: three videos with the same cards as the Play page */}
      {videos.length > 0 && (
        <section className="py-20 border-t border-border">
          <div className="container mx-auto px-4">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
              <div className="max-w-2xl">
                <RevealText as="h2" text={t('play.title')} className="font-display text-[32px] md:text-[44px] font-semibold" />
                <p className="mt-3 text-lg text-muted-foreground">{t('play.description')}</p>
              </div>
              <Button asChild variant="outline" className={OUTLINE_FILL}>
                <Link to="/play">
                  {t('home.all_videos')}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {newestFirst(videos).slice(0, 3).map((video, index) => (
                <ClipReveal key={video.videoId} delay={index * 0.08}>
                  <VideoCard video={video} label={t('play.title')} onPlay={() => navigate(`/play?v=${video.videoId}`)} />
                </ClipReveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Upcoming Events */}
      {upcomingEvents.length > 0 && <section className="py-20 border-t border-border">
        <div className="container mx-auto px-4">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
            <RevealText as="h2" text={t('home.upcoming_events')} className="font-display text-[32px] md:text-[44px] font-semibold leading-tight tracking-tight" />
            <Button asChild variant="outline" className={OUTLINE_FILL}>
              <Link to="/resources">
                {t('home.view_all_events')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
          <EventList events={upcomingEvents} />
        </div>
      </section>}

      {/* Instagram: header row like the videos section, then one band of rounded portrait tiles */}
      {igPosts.length > 0 && (
        <section className="py-20 border-t border-border">
          <div className="container mx-auto px-4">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
              <RevealText as="h2" text={t('home.instagram_title')} className="font-display text-[32px] md:text-[44px] font-semibold leading-tight tracking-tight" />
              <Button asChild variant="outline" className={OUTLINE_FILL}>
                <a href="https://instagram.com/elpisworship" target="_blank" rel="noopener noreferrer">
                  <Instagram className="h-4 w-4" aria-hidden="true" />
                  {t('home.instagram_cta')}
                </a>
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {igPosts.map((post, index) => (
                <ClipReveal key={post.id} delay={(index % 5) * 0.05} className={index >= 6 ? 'hidden lg:block' : undefined}>
                  <a
                    href={post.permalink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group relative block aspect-[4/5] overflow-hidden rounded-2xl bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    <img src={post.imageUrl} alt="Elpis Worship on Instagram" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
                    <span className="absolute inset-0 bg-black/0 transition-colors duration-200 group-hover:bg-black/25" aria-hidden="true" />
                    <Instagram className="absolute right-3 top-3 h-5 w-5 text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100 [@media(hover:none)]:hidden" aria-hidden="true" />
                  </a>
                </ClipReveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Support: big title on the left, why and the action on the right */}
      <section className="py-20 md:py-28 border-t border-border">
        <div className="container mx-auto px-4 grid gap-8 md:grid-cols-2 md:gap-16">
          <RevealText as="h2" text={t('donate.title')} className="font-display text-[36px] md:text-[56px] font-bold leading-[1.05] tracking-tight" />
          <div className="md:pt-2">
            <RevealText
              as="p"
              split={false}
              text={t('donate.message')}
              delay={0.2}
              className="text-lg md:text-xl text-muted-foreground leading-relaxed mb-8"
            />
            <PopIn delay={0.3}>
              <Button asChild size="lg" className="btn-fill px-7 text-base">
                <Link to="/donate">
                  {t('donate.cta')}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </PopIn>
          </div>
        </div>
      </section>
    </Layout>
  );
};

export default Index;
