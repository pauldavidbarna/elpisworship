import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, ArrowRight } from 'lucide-react';
import logo144 from '@/assets/logo-144.png';
import logo384 from '@/assets/logo-384.png';

// Same idea as the home hero: an inset dark frame with rounded corners, the motto set
// large on the site's 1140px edge, then the links in plain columns and a hairline base.
const Footer = () => {
  const { t } = useTranslation();

  const pages = [
    { path: '/', label: t('nav.home') },
    { path: '/about', label: t('nav.about') },
    { path: '/play', label: t('nav.play') },
    { path: '/lyrics', label: t('nav.lyrics') },
    { path: '/resources', label: t('nav.resources') },
    { path: '/donate', label: t('nav.donate') },
    { path: '/contact', label: t('nav.contact') },
  ];

  const socials = [
    { href: 'https://instagram.com/elpisworship', label: 'Instagram' },
    { href: 'https://youtube.com/@elpisworship', label: 'YouTube' },
    { href: 'https://open.spotify.com/artist/6Vpsb6n5cBmH3midkqMeE0?si=8WeWEnprTZWeZfXx1cRt1g', label: 'Spotify' },
    { href: 'https://www.facebook.com/elpisworship2022', label: 'Facebook' },
    { href: 'https://www.tiktok.com/@elpis_worship', label: 'TikTok' },
  ];

  const linkClass = 'text-secondary-foreground/75 hover:text-secondary-foreground transition-colors';

  return (
    <footer className="px-2 pb-2 pt-10 sm:px-3 sm:pb-3 md:pt-16">
      <div className="rounded-[28px] bg-secondary text-secondary-foreground">
        <div className="container mx-auto px-4 pt-14 pb-8 md:pt-20">
          {/* Motto and the two things people come back for */}
          <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
            <p className="font-display text-[40px] sm:text-[56px] lg:text-[72px] font-bold leading-[1] tracking-tight max-w-3xl">
              {t('footer.tagline')}
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/contact"
                className="inline-flex h-12 items-center gap-2 rounded-full bg-primary px-6 font-semibold text-primary-foreground transition-[background-color,transform] duration-150 hover:bg-primary/90 active:scale-[0.97]"
              >
                {t('nav.contact')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/donate"
                className="inline-flex h-12 items-center rounded-full border border-secondary-foreground/30 px-6 font-semibold transition-[background-color,color,transform] duration-150 hover:bg-secondary-foreground hover:text-secondary active:scale-[0.97]"
              >
                {t('nav.donate')}
              </Link>
            </div>
          </div>

          {/* Links */}
          <div className="mt-16 grid grid-cols-2 gap-10 border-t border-secondary-foreground/15 pt-10 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
            <Link to="/" className="col-span-2 md:col-span-1 inline-flex items-center gap-3 self-start">
              <img src={logo144} srcSet={`${logo144} 2x, ${logo384} 3x`} width={56} height={56} loading="lazy" alt="" className="h-14 w-14" />
              <span className="font-display text-xl font-semibold">Elpis Worship</span>
            </Link>

            <nav aria-label={t('footer.quick_links')}>
              <p className="mb-4 text-sm text-secondary-foreground/50">{t('footer.quick_links')}</p>
              <ul className="space-y-2.5">
                {pages.map((page) => (
                  <li key={page.path}><Link to={page.path} className={linkClass}>{page.label}</Link></li>
                ))}
              </ul>
            </nav>

            <div>
              <p className="mb-4 text-sm text-secondary-foreground/50">{t('contact.follow_us')}</p>
              <ul className="space-y-2.5">
                {socials.map((social) => (
                  <li key={social.label}>
                    <a href={social.href} target="_blank" rel="noopener noreferrer" className={`group inline-flex items-center gap-1.5 ${linkClass}`}>
                      {social.label}
                      <ArrowUpRight className="h-3.5 w-3.5 opacity-60 transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Base */}
          <div className="mt-14 flex flex-col gap-3 border-t border-secondary-foreground/15 pt-6 text-sm text-secondary-foreground/50 sm:flex-row sm:items-center sm:justify-between">
            <p>{t('footer.copyright')}</p>
            <Link to="/privacy" className="hover:text-secondary-foreground transition-colors">
              {t('cookie.privacy')}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
