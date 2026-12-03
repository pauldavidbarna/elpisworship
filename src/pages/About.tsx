import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Target, Heart, Lightbulb, Instagram } from 'lucide-react';
import { Layout } from '@/components/layout';
import { PageHero } from '@/components/PageHero';
import LazyImage from '@/components/ui/lazy-image';
import { useResourcesData } from '@/hooks/useResourcesData';
import { usePageMeta } from '@/hooks/usePageMeta';
import { ClipReveal, RevealText } from '@/components/motion';

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const About = () => {
  const { t, i18n } = useTranslation();
  usePageMeta('About', 'Learn about Elpis Worship — who we are, our mission and the team behind the music.');
  const { team } = useResourcesData();
  const shuffledTeam = useMemo(() => shuffle(team), [team]);

  const missionItems = [
    {
      icon: Target,
      title: t('about.mission_1_title'),
      description: t('about.mission_1'),
    },
    {
      icon: Heart,
      title: t('about.mission_2_title'),
      description: t('about.mission_2'),
    },
    {
      icon: Lightbulb,
      title: t('about.mission_3_title'),
      description: t('about.mission_3'),
    },
  ];

  return (
    <Layout>
      <PageHero title={t('about.title')} subtitle={t('about.motto')} />

      {/* Who We Are: heading left, story right */}
      <section className="py-20 md:py-28">
        <div className="container mx-auto px-4 grid gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-16">
          <RevealText as="h2" text={t('about.who_we_are')} className="font-display text-[32px] md:text-[44px] font-semibold leading-tight tracking-tight" />
          <RevealText
            as="p"
            split={false}
            text={t('about.who_we_are_text')}
            delay={0.2}
            className="text-lg md:text-xl text-muted-foreground leading-relaxed md:pt-2"
          />
        </div>
      </section>

      {/* Our Name: story on the left, the word as a dictionary entry on the right */}
      <section className="py-20 md:py-28 border-t border-border">
        <div className="container mx-auto px-4 grid gap-10 md:grid-cols-2 md:items-center md:gap-16">
          <div>
            <RevealText as="h2" text={t('about.our_name')} className="font-display text-[32px] md:text-[44px] font-semibold leading-tight tracking-tight mb-6" />
            <RevealText
              as="p"
              split={false}
              text={t('about.our_name_text')}
              delay={0.2}
              className="text-lg md:text-xl text-muted-foreground leading-relaxed"
            />
          </div>
          {/* The word as a dictionary entry: headword, pronunciation, part of speech, senses, a citation */}
          <ClipReveal>
            <article lang="el" className="rounded-[28px] border border-border bg-card p-8 md:p-10" aria-label="ελπίς">
              <p className="font-display text-[64px] md:text-[88px] font-bold leading-none tracking-tight text-primary-ink">ελπίς</p>
              <p className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-muted-foreground">
                <span className="font-mono text-base">/elˈpis/</span>
                <span lang={i18n.language === 'gr' ? 'el' : 'en'} className="italic">{t('about.dict_pos')}</span>
                <span>ελπίδος</span>
              </p>
              <ol lang={i18n.language === 'gr' ? 'el' : 'en'} className="mt-6 space-y-3 border-t border-border pt-6">
                {[t('about.dict_def_1'), t('about.dict_def_2')].map((def, i) => (
                  <li key={i} className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-2 text-lg">
                    <span className="font-semibold text-primary-ink">{i + 1}.</span>
                    <span>{def}</span>
                  </li>
                ))}
              </ol>
              <figure className="mt-6 border-t border-border pt-6">
                <blockquote className="text-lg italic">«νυνί δε μένει πίστις, ελπίς, αγάπη»</blockquote>
                <figcaption lang={i18n.language === 'gr' ? 'el' : 'en'} className="mt-2 text-sm text-muted-foreground">{t('about.dict_ref')}</figcaption>
              </figure>
            </article>
          </ClipReveal>
        </div>
      </section>

      {/* Our Mission */}
      <section className="py-20 md:py-28 border-t border-border">
        <div className="container mx-auto px-4">
          <div className="grid gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-16">
            <RevealText as="h2" text={t('about.our_mission')} className="font-display text-[32px] md:text-[44px] font-semibold leading-tight tracking-tight" />
            <div className="border-t border-border">
              {missionItems.map((item, index) => (
                <ClipReveal key={item.title} delay={index * 0.1}>
                  <div className="grid grid-cols-1 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-2 md:gap-10 py-8 border-b border-border">
                    <h3 className="font-display font-semibold text-2xl flex items-center gap-3">
                      <item.icon className="h-6 w-6 text-primary-ink shrink-0" aria-hidden="true" />
                      {item.title}
                    </h3>
                    <p className="text-lg text-muted-foreground leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </ClipReveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Meet the Team */}
      <section className="py-20 md:py-28 border-t border-border">
        <div className="container mx-auto px-4">
          <div>
            <RevealText as="h2" text={t('about.meet_the_team')} className="font-display text-[32px] md:text-[44px] font-semibold leading-tight tracking-tight mb-10" />
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-x-4 gap-y-8">
              {shuffledTeam.map((member, index) => (
                <ClipReveal key={member.id} delay={(index % 4) * 0.08} className="group">
                  {/* Photo-first: the portrait is the card, the name sits under it without a box */}
                  <figure>
                    <div className="aspect-[4/5] overflow-hidden rounded-2xl bg-muted">
                      {member.image
                        ? <LazyImage src={member.image} alt={member.name || member.role} loading="lazy" wrapperClassName="w-full h-full" className="w-full h-full object-cover" style={{ objectPosition: `${member.imagePosX ?? 50}% ${member.imagePosY ?? 50}%` }} />
                        : <div className="w-full h-full flex items-center justify-center text-muted-foreground/40 text-4xl font-bold" aria-hidden="true">{(member.name || member.role)[0]}</div>
                      }
                    </div>
                    <figcaption className="pt-3 px-1">
                      {member.name && <p className="font-semibold leading-snug">{member.name}</p>}
                      <p className="text-sm text-muted-foreground">{member.role}</p>
                      {member.description && <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{member.description}</p>}
                      {member.instagram && (
                        <a
                          href={member.instagram.startsWith('http') ? member.instagram : `https://instagram.com/${member.instagram}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 mt-1 text-sm text-muted-foreground hover:text-primary-ink transition-colors"
                        >
                          <Instagram className="h-3.5 w-3.5" aria-hidden="true" />
                          @{member.instagram.replace(/.*instagram\.com\//, '').replace(/\/$/, '')}
                        </a>
                      )}
                    </figcaption>
                  </figure>
                </ClipReveal>
              ))}
            </div>

          </div>
        </div>
      </section>
    </Layout>
  );
};

export default About;
