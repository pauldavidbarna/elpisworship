import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion'; // AnimatePresence used for PdfViewer
import { PopIn, RevealText } from '@/components/motion';
import { Music, Download, Search, X, Play, Loader2 } from 'lucide-react';
import { Layout } from '@/components/layout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { usePageMeta } from '@/hooks/usePageMeta';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { type Song } from '@/lib/resourcesData';
import { useResourcesData, useResourcesLoaded } from '@/hooks/useResourcesData';
import { downloadPdf, getPdfURL } from '@/lib/pdfStorage';
import { trackEvent } from '@/hooks/useAnalytics';
import { fetchCached } from '@/lib/apiCache';
import PdfPages from '@/components/PdfPages';

// Phones and tablets can't fit an <iframe> PDF to the screen width, so draw the pages ourselves.
const isTouchDevice = () => window.matchMedia('(pointer: coarse)').matches;

// Latin letters that look like Greek capitals sometimes slip into video titles
// (e.g. "H Καλοσύνη"), so fold them before comparing.
const LATIN_TO_GREEK: Record<string, string> = {
  a: 'α', b: 'β', e: 'ε', h: 'η', i: 'ι', k: 'κ', m: 'μ', n: 'ν',
  o: 'ο', p: 'ρ', t: 'τ', x: 'χ', y: 'υ', z: 'ζ',
};

function normalizeTitle(s: string): string {
  return s
    .replace(/-\s*elpis worship.*$/i, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/ς/g, 'σ')
    .replace(/[a-z]/g, (c) => LATIN_TO_GREEK[c] ?? c)
    .replace(/[^\p{L}\p{N}]+/gu, '');
}

// Prefer the channel playlist: YouTube search can miss newly uploaded videos.
async function findVideoId(title: string): Promise<string | null> {
  const wanted = normalizeTitle(title);
  try {
    const playlist = await fetchCached<{ videoId: string; title: string }[]>('/api/youtube-playlist');
    const match = playlist.find((v) => normalizeTitle(v.title) === wanted);
    if (match) return match.videoId;
  } catch (e) {
    console.error(e);
  }
  const res = await fetch(`/api/youtube-search?q=${encodeURIComponent(`${title} - Elpis Worship`)}`);
  const data = await res.json();
  return data.videoId ?? null;
}

// ── PDF Viewer Modal ────────────────────────────────────────────────────────

function PdfViewer({ song, onClose }: { song: Song; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const trapRef = useFocusTrap(onClose);
  const displayTitle = i18n.language === 'en' && song.titleEn ? song.titleEn : song.title;
  const [mode, setMode] = useState<'chords' | 'lyrics'>(
    song.chordsPdfKey ? 'chords' : 'lyrics'
  );
  const [downloading, setDownloading] = useState(false);
  const [ytVideoId, setYtVideoId] = useState<string | null>(null);
  const [loadingYt, setLoadingYt] = useState(false);

  const activeKey = mode === 'chords' ? song.chordsPdfKey : song.lyricsPdfKey;
  const pdfUrl = activeKey ? getPdfURL(activeKey) : null;

  useEffect(() => {
    trackEvent('song_view', { song_title: song.title });
  }, [song.title]);

  // Find the video while the song is open, so tapping Play shows the player in the same
  // tap. iOS Safari only lets a video autoplay with sound right after the tap.
  const videoIdRef = useRef<Promise<string | null> | null>(null);
  useEffect(() => {
    const lookup = findVideoId(song.title).catch((e) => { console.error(e); return null; });
    videoIdRef.current = lookup;
  }, [song.title]);

  const handleDownload = async () => {
    if (!activeKey) return;
    setDownloading(true);
    const filename = mode === 'chords'
      ? `${song.title} - Lyrics & Chords.pdf`
      : `${song.title} - Lyrics.pdf`;
    trackEvent('pdf_download', { song_title: song.title, pdf_type: mode });
    try { await downloadPdf(activeKey, filename); }
    finally { setDownloading(false); }
  };

  const [ytError, setYtError] = useState(false);

  const handlePlay = async () => {
    if (ytVideoId) { setYtVideoId(null); return; }
    setYtError(false);
    setLoadingYt(true);
    try {
      const videoId = await (videoIdRef.current ?? findVideoId(song.title));
      if (videoId) {
        setYtVideoId(videoId);
        trackEvent('song_play', { song_title: song.title });
      } else {
        setYtError(true);
      }
    } catch (e) {
      console.error(e);
      setYtError(true);
    } finally {
      setLoadingYt(false);
    }
  };

  return (
    <div
      ref={trapRef}
      role="dialog"
      aria-modal="true"
      aria-label={displayTitle}
      className="fixed inset-0 z-[100] bg-black/80 flex flex-col"
      onClick={onClose}
    >
      {/* Toolbar */}
      <div
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between px-4 py-3 bg-background border-b shrink-0 gap-2"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Row 1 (mobile): Title + Close */}
        <div className="flex items-center justify-between gap-2">
          <p className="font-semibold text-sm truncate">{displayTitle}</p>
          <button
            className="sm:hidden w-8 h-8 rounded-full flex items-center justify-center hover:bg-muted transition-colors shrink-0"
            onClick={onClose}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Row 2 (mobile) / rest of row (desktop): Toggle + Actions */}
        <div className="flex items-center justify-between sm:justify-end gap-2">
          {/* PDF toggle */}
          <div className="flex items-center gap-1 bg-muted rounded-lg p-1">
            <button
              className={`px-3 py-1 rounded-md text-xs sm:text-sm font-medium transition-colors ${
                mode === 'chords' ? 'bg-background shadow text-foreground' : 'text-muted-foreground hover:text-foreground'
              }`}
              onClick={() => setMode('chords')}
              disabled={!song.chordsPdfKey}
            >
              {t('lyrics.view_chords')}
            </button>
            <button
              className={`px-3 py-1 rounded-md text-xs sm:text-sm font-medium transition-colors ${
                mode === 'lyrics' ? 'bg-background shadow text-foreground' : 'text-muted-foreground hover:text-foreground'
              }`}
              onClick={() => setMode('lyrics')}
              disabled={!song.lyricsPdfKey}
            >
              {t('lyrics.view_lyrics')}
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              size="sm"
              variant={ytVideoId ? 'default' : 'outline'}
              onClick={handlePlay}
              disabled={loadingYt}
            >
              {loadingYt
                ? <Loader2 className="h-4 w-4 animate-spin" />
                : <Play className="h-4 w-4 sm:mr-1" fill={ytVideoId ? 'currentColor' : 'none'} />
              }
              <span className="hidden sm:inline">{ytVideoId ? t('lyrics.stop') : t('lyrics.play')}</span>
            </Button>

            <Button size="sm" variant="outline" onClick={handleDownload} disabled={!activeKey || downloading}>
              <Download className="h-4 w-4 sm:mr-1" />
              <span className="hidden sm:inline">{downloading ? '...' : t('lyrics.download')}</span>
            </Button>

            {/* Close — desktop only */}
            <button
              className="hidden sm:flex w-8 h-8 rounded-full items-center justify-center hover:bg-muted transition-colors"
              onClick={onClose}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>

      {/* PDF embed */}
      <div className="flex-1 overflow-hidden relative" onClick={(e) => e.stopPropagation()}>
        {pdfUrl && isTouchDevice() ? (
          <PdfPages key={pdfUrl} url={pdfUrl} title={displayTitle} />
        ) : pdfUrl ? (
          <iframe
            key={pdfUrl}
            src={`${pdfUrl}#view=FitH&toolbar=0`}
            className="w-full h-full border-0"
            title={song.title}
          />
        ) : (
          <div className="h-full flex items-center justify-center text-muted-foreground">
            {t('lyrics.no_pdf')}
          </div>
        )}

        {ytError && !ytVideoId && (
          <p
            role="status"
            className="absolute bottom-4 right-4 left-4 sm:left-auto sm:w-80 rounded-xl bg-black text-white text-sm px-4 py-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {t('lyrics.video_not_found')}
          </p>
        )}

        {/* Floating YouTube mini-player */}
        <AnimatePresence>
          {ytVideoId && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              transition={{ duration: 0.2 }}
              className="absolute bottom-4 right-4 w-72 md:w-80 shadow-2xl rounded-xl overflow-hidden bg-black border border-white/10"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-3 py-2 bg-black/90">
                <span className="text-white/80 text-xs truncate pr-2">{displayTitle} — Elpis Worship</span>
                <button
                  className="text-white/60 hover:text-white shrink-0 transition-colors"
                  onClick={() => setYtVideoId(null)}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="aspect-video">
                <iframe
                  src={`https://www.youtube.com/embed/${ytVideoId}?autoplay=1&playsinline=1&rel=0`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full"
                  title={song.title}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

// ── Main page ───────────────────────────────────────────────────────────────

const Lyrics = () => {
  usePageMeta('Lyrics & Chords', 'View and download PDF lyrics and chord sheets for Elpis Worship songs.');
  const { t, i18n } = useTranslation();
  const { songs } = useResourcesData();
  const loaded = useResourcesLoaded();
  const [search, setSearch] = useState('');
  const [viewing, setViewing] = useState<Song | null>(null);

  const songTitle = (s: Song) =>
    i18n.language === 'en' && s.titleEn ? s.titleEn : s.title;

  const normalize = (str: string) =>
    str.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  const filtered = songs
    .filter((s) => {
      const q = normalize(search);
      return normalize(s.title).includes(q) || normalize(s.titleEn ?? '').includes(q);
    })
    .sort((a, b) => songTitle(a).localeCompare(songTitle(b), i18n.language === 'en' ? 'en' : 'el'));

  return (
    <Layout>
      {/* Hero */}
      <section className="py-20 md:py-28 hero-gradient text-white text-center">
        <div className="container mx-auto px-4">
          <PopIn trigger="mount" className="mb-4">
            <Music className="h-14 w-14 text-primary-ink" />
          </PopIn>
          <RevealText
            as="h1"
            trigger="mount"
            text={t('lyrics.title')}
            delay={0.15}
            className="font-display text-[42px] md:text-[62px] font-bold mb-4"
          />
          <RevealText
            as="p"
            split={false}
            trigger="mount"
            text={t('lyrics.subtitle')}
            delay={0.45}
            className="text-white/70 text-lg max-w-xl mx-auto"
          />
        </div>
      </section>

      {/* Content */}
      <section className="py-16">
        <div className="container mx-auto px-4 max-w-2xl">
          {/* Search */}
          <div className="relative mb-8">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('lyrics.search')}
              className="pl-9"
            />
          </div>

          {/* Song list */}
          {songs.length === 0 && !loaded ? (
            <div className="flex justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : filtered.length === 0 ? (
            <p className="text-center text-muted-foreground py-16">{t('lyrics.no_songs')}</p>
          ) : (
            <div className="space-y-3">
              {filtered.map((song) => (
                <div key={song.id}>
                  <Card
                    className="border-0 shadow-md overflow-hidden cursor-pointer select-none hover:shadow-lg transition-shadow"
                    tabIndex={0}
                    role="button"
                    aria-label={songTitle(song)}
                    onClick={() => setViewing(song)}
                    onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setViewing(song)}
                  >
                    <CardContent className="p-0">
                      <div className="flex items-center gap-3 px-5 py-4 hover:bg-muted/40 transition-colors">
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                          <Music className="h-4 w-4 text-primary-ink" />
                        </div>
                        <span className="font-medium flex-1">{songTitle(song)}</span>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* PDF Viewer */}
      <AnimatePresence>
        {viewing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            <PdfViewer song={viewing} onClose={() => setViewing(null)} />
          </motion.div>
        )}
      </AnimatePresence>
    </Layout>
  );
};

export default Lyrics;
