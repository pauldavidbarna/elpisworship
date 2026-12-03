import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Instagram } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Layout } from '@/components/layout';
import { EventList } from '@/components/EventRow';
import { VideoCard, newestFirst, type YTVideo } from '@/components/VideoCard';
import heroImage from '@/assets/hero-worship.jpg';

import { isUpcomingEvent } from '@/lib/resourcesData';
import { useResourcesData } from '@/hooks/useResourcesData';
import { usePageMeta } from '@/hooks/usePageMeta';
import { fetchCached } from '@/lib/apiCache';
import { ClipReveal, PopIn, RevealText } from '@/components/motion';
import { OUTLINE_FILL } from '@/lib/motion';

interface IGPost {
  id: string;
  mediaType: string;
  imageUrl: string;
  permalink: string;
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
      .then((data) => { if (Array.isArray(data)) setIgPosts(data.slice(0, 6)); })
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
        <div className="relative overflow-hidden rounded-[28px] bg-black h-[calc(100svh-4.5rem)] md:h-[calc(100svh-5.75rem)] min-h-[560px] max-h-[980px]">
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
      <section className="py-20 md:py-32">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto text-center">
            <RevealText
              as="h2"
              text={t('home.who_we_are_title')}
              className="font-display text-[32px] md:text-[44px] font-semibold mb-6"
            />
            <RevealText
              as="p"
              split={false}
              text={t('home.who_we_are_text')}
              delay={0.2}
              className="text-lg md:text-xl text-muted-foreground mb-8 leading-relaxed max-w-[65ch] mx-auto"
            />
            <PopIn delay={0.3}>
              <Button asChild variant="outline" size="lg" className={OUTLINE_FILL}>
                <Link to="/about">
                  {t('home.read_more')}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </PopIn>
          </div>
        </div>
      </section>

      {/* From Elpis Play: three videos with the same cards as the Play page */}
      {videos.length > 0 && (
        <section className="py-20">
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
      {upcomingEvents.length > 0 && <section className="py-20">
        <div className="container mx-auto px-4">
          <div>
            <RevealText
              as="h2"
              text={t('home.upcoming_events')}
              className="font-display text-[32px] md:text-[44px] font-semibold text-center mb-12"
            />

            <div className="max-w-3xl mx-auto">
              <EventList events={upcomingEvents} />
            </div>

            <div className="text-center mt-10">
              <PopIn>
                <Button asChild variant="outline" className={OUTLINE_FILL}>
                  <Link to="/resources">
                    {t('home.view_all_events')}
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
              </PopIn>
            </div>
          </div>
        </div>
      </section>}

      {/* Instagram Grid */}
      {igPosts.length > 0 && (
        <section className="py-20">
          <div className="container mx-auto px-4">
            <div className="text-center mb-10">
              <div className="flex items-center justify-center gap-2 mb-2">
                <PopIn>
                  <Instagram className="h-6 w-6 text-primary-ink" />
                </PopIn>
                <RevealText as="h2" text={t('home.instagram_title')} className="font-display text-[32px] md:text-[44px] font-semibold" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1 sm:gap-2 max-w-3xl mx-auto">
              {igPosts.map((post, index) => (
                <ClipReveal key={post.id} delay={(index % 3) * 0.08} className="bg-muted" innerClassName="relative">
                  <a
                    href={post.permalink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="relative block overflow-hidden group" style={{ aspectRatio: '4/5' }}
                  >
                    <img
                      src={post.imageUrl}
                      alt="Elpis Worship on Instagram"
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <Instagram className="h-8 w-8 text-white" />
                    </div>
                  </a>
                </ClipReveal>
              ))}
            </div>
            <div className="text-center mt-8">
              <PopIn>
                <Button asChild variant="outline" size="lg" className={OUTLINE_FILL}>
                  <a href="https://instagram.com/elpisworship" target="_blank" rel="noopener noreferrer">
                    <Instagram className="mr-2 h-4 w-4" />
                    {t('home.instagram_cta')}
                  </a>
                </Button>
              </PopIn>
            </div>
          </div>
        </section>
      )}

      {/* Call to Action */}
      <section className="py-20 md:py-32 hero-gradient text-white">
        <div className="container mx-auto px-4 text-center">
          <div className="max-w-3xl mx-auto">
            <RevealText
              as="h2"
              text={t('about.motto')}
              className="font-display text-[32px] md:text-[44px] font-semibold mb-6"
            />
            <RevealText
              as="p"
              split={false}
              text={t('donate.message')}
              delay={0.2}
              className="text-lg text-white/80 mb-8"
            />
            <PopIn delay={0.3}>
              <Button
                asChild
                size="lg"
                className="btn-fill text-lg px-8 py-6 bg-primary hover:bg-primary"
              >
                <Link to="/donate">
                  {t('donate.cta')}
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
