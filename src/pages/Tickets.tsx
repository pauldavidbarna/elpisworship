import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { Calendar, CalendarPlus, Clock, Instagram, Loader2, MapPin, MailCheck, Minus, Plus, Ticket as TicketIcon, Users } from 'lucide-react';
import { Layout } from '@/components/layout';
import { PageHero } from '@/components/PageHero';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { PopIn, RevealText } from '@/components/motion';
import { usePageMeta } from '@/hooks/usePageMeta';
import { ticketEvent } from '@/config/ticketEvent';
import { EASE_OUT } from '@/lib/motion';
import {
  eventLang, formatEventDate, formatEventTime, googleCalendarUrl, loadRecaptcha, recaptchaToken, useTicketStats,
} from '@/lib/tickets';

type Field = 'name' | 'email' | 'phone' | 'guests' | 'gdpr' | 'recaptcha';
type Outcome =
  | { kind: 'ok' | 'resent'; email: string; emailSent: boolean }
  | { kind: 'full' | 'closed' };

function AnimatedNumber({ value }: { value: number }) {
  return (
    <span className="relative inline-flex overflow-hidden align-bottom tabular-nums">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={{ y: '-100%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '100%', opacity: 0 }}
          transition={{ duration: 0.35, ease: EASE_OUT }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function SeatCounter({ remaining, capacity, showCount }: { remaining: number; capacity: number; showCount: boolean }) {
  const { t } = useTranslation();
  const claimedPct = Math.min(100, ((capacity - remaining) / capacity) * 100);
  if (remaining === 0) {
    return <p className="font-display text-2xl font-semibold">{t('tickets.sold_out_badge')}</p>;
  }
  if (!showCount) {
    return <p className="font-medium">{t('tickets.limited', { capacity })}</p>;
  }
  // Split the sentence around the number so the number alone can animate.
  const [before, after] = t('tickets.remaining', { remaining: '\u0000', capacity }).split('\u0000');
  return (
    <div aria-live="polite">
      <p className="font-medium mb-3">
        {before}<AnimatedNumber value={remaining} />{after}
      </p>
      <div className="h-2 rounded-full bg-muted overflow-hidden">
        {/* scaleX instead of width keeps the fill on the compositor. */}
        <motion.div
          className="h-full w-full origin-left bg-primary rounded-full"
          initial={false}
          animate={{ scaleX: claimedPct / 100 }}
          transition={{ duration: 0.6, ease: EASE_OUT }}
        />
      </div>
    </div>
  );
}

const Tickets = () => {
  const { t, i18n } = useTranslation();
  const lang = eventLang(i18n.language);
  usePageMeta(ticketEvent.title[lang], t('tickets.meta_description'));
  const { stats, setStats } = useTicketStats();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [guests, setGuests] = useState(1);
  const [guestName, setGuestName] = useState('');
  const [gdpr, setGdpr] = useState(false);
  const [newsletter, setNewsletter] = useState(false);
  const [website, setWebsite] = useState(''); // honeypot
  const [submitting, setSubmitting] = useState(false);
  const [fieldError, setFieldError] = useState<Field | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  useEffect(() => {
    if (ticketEvent.enabled) loadRecaptcha();
  }, []);

  const soldOut = stats?.enabled && stats.remaining === 0;
  // The stepper never offers more people than there are seats left.
  const maxGroup = Math.max(1, Math.min(ticketEvent.maxGroupSize, stats?.remaining ?? ticketEvent.maxGroupSize));
  useEffect(() => {
    if (guests > maxGroup) setGuests(maxGroup);
  }, [guests, maxGroup]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldError(null);
    setFormError(null);
    if (!gdpr) return setFieldError('gdpr');
    setSubmitting(true);
    try {
      const res = await fetch('/api/tickets?action=claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name, email, phone, guests, guestName, gdpr, newsletter, website, lang,
          recaptcha: await recaptchaToken(),
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { status?: string; field?: Field; emailSent?: boolean; remaining?: number };
      if (body.status === 'invalid' && body.field) return setFieldError(body.field);
      if (res.status === 429) return setFormError(t('tickets.err_rate'));
      if (body.status === 'ok' || body.status === 'resent') {
        setOutcome({ kind: body.status, email: email.trim().toLowerCase(), emailSent: body.emailSent !== false });
        if (body.status === 'ok' && stats?.remaining) setStats({ ...stats, claimed: (stats.claimed ?? 0) + guests, remaining: Math.max(0, stats.remaining - guests) });
        return;
      }
      if (body.status === 'full') {
        setOutcome({ kind: 'full' });
        if (stats) setStats({ ...stats, remaining: 0 });
        return;
      }
      if (body.status === 'not_enough' && body.remaining != null) {
        if (stats) setStats({ ...stats, remaining: body.remaining });
        return setFormError(`${t('tickets.not_enough_title')}. ${t('tickets.not_enough_text', { count: body.remaining })}`);
      }
      if (body.status === 'closed') return setOutcome({ kind: 'closed' });
      setFormError(t('tickets.err_generic'));
    } catch {
      setFormError(t('tickets.err_generic'));
    } finally {
      setSubmitting(false);
    }
  };

  const reset = () => {
    setName(''); setEmail(''); setPhone(''); setGuests(1); setGuestName('');
    setGdpr(false); setNewsletter(false); setOutcome(null);
  };

  const errorText = (f: Field) => (fieldError === f ? <p className="text-sm text-destructive mt-1">{t(`tickets.err_${f}`)}</p> : null);

  const details = [
    { icon: Calendar, label: t('tickets.date'), value: formatEventDate(ticketEvent.startsAt, lang) },
    { icon: Clock, label: t('tickets.time'), value: `${formatEventTime(ticketEvent.startsAt, lang)} – ${formatEventTime(ticketEvent.endsAt, lang)}` },
    { icon: MapPin, label: t('tickets.venue'), value: `${ticketEvent.venue.name}, ${ticketEvent.venue.address}`, extra: ticketEvent.venue.landmark?.[lang] },
  ];

  // ?preview shows the full page while it's still hidden; the API keeps refusing sign-ups.
  const preview = new URLSearchParams(window.location.search).has('preview');

  if (!ticketEvent.enabled && !preview) {
    return (
      <Layout>
        <PageHero title={t('tickets.coming_soon_title')} subtitle={t('tickets.coming_soon_text')}>
          <Button asChild size="lg">
            <a href="https://instagram.com/elpisworship" target="_blank" rel="noopener noreferrer"><Instagram className="h-4 w-4" aria-hidden="true" />Instagram</a>
          </Button>
        </PageHero>
      </Layout>
    );
  }

  return (
    <Layout>
      {/* Hero: the event on the left in the inner-page title style, the poster on the right */}
      <section className="border-b border-border">
        <div className="container mx-auto px-4 pt-14 pb-12 md:pt-24 md:pb-16 grid gap-10 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:gap-16 md:items-end">
          <div className="min-w-0">
            <RevealText
              as="h1"
              trigger="mount"
              text={ticketEvent.title[lang]}
              className="font-display text-[44px] md:text-[72px] font-bold leading-[1.05] tracking-tight break-words"
            />
            <p className="mt-5 text-lg md:text-xl text-muted-foreground max-w-xl">{ticketEvent.subtitle[lang]}</p>

            <dl className="mt-10 border-t border-border">
              {details.map(({ icon: Icon, label, value, extra }) => (
                <div key={label} className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-3 border-b border-border py-4 sm:grid-cols-[1.5rem_6rem_minmax(0,1fr)]">
                  <Icon className="h-5 w-5 text-primary-ink mt-0.5" aria-hidden="true" />
                  <dt className="text-sm text-muted-foreground sm:pt-0.5">{label}</dt>
                  <dd className="col-start-2 sm:col-start-3 font-medium break-words">
                    {value}
                    {extra && <span className="block text-sm font-normal text-muted-foreground">{extra}</span>}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild variant="outline">
                <a href={ticketEvent.venue.mapsUrl} target="_blank" rel="noopener noreferrer"><MapPin className="h-4 w-4" aria-hidden="true" />{t('tickets.open_map')}</a>
              </Button>
              <Button asChild variant="outline">
                <a href={googleCalendarUrl(lang)} target="_blank" rel="noopener noreferrer"><CalendarPlus className="h-4 w-4" aria-hidden="true" />{t('tickets.add_calendar')}</a>
              </Button>
            </div>
          </div>

          {ticketEvent.posterPath && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: EASE_OUT }}
              className="overflow-hidden rounded-[28px] border border-border bg-muted"
            >
              <img
                src={ticketEvent.posterPath}
                alt={ticketEvent.title[lang]}
                className="block w-full h-auto"
                onError={(e) => { e.currentTarget.parentElement!.style.display = 'none'; }}
              />
            </motion.div>
          )}
        </div>
      </section>

      {/* Reservation: heading and seats on the left, the form on the right */}
      <section className="py-20 md:py-28">
        <div className="container mx-auto px-4 grid gap-10 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-16">
          <div className="md:sticky md:top-28 md:self-start">
            <RevealText as="h2" text={t('tickets.form_title')} className="font-display text-[32px] md:text-[44px] font-semibold leading-tight tracking-tight" />
            <p className="mt-4 text-lg text-muted-foreground">{t('tickets.form_subtitle', { max: ticketEvent.maxGroupSize })}</p>
            {stats?.enabled && stats.capacity != null && stats.remaining != null && (
              <div className="mt-8 border-t border-border pt-6">
                <SeatCounter remaining={stats.remaining} capacity={stats.capacity} showCount={!!stats.showCount} />
              </div>
            )}
          </div>

          <div className="rounded-[28px] border border-border bg-card p-5 sm:p-8 md:p-10">
            {outcome?.kind === 'ok' || outcome?.kind === 'resent' ? (
              <div className="py-2">
                <PopIn trigger="mount" className="mb-5 inline-flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <MailCheck className="h-7 w-7" aria-hidden="true" />
                </PopIn>
                <h2 className="font-display text-3xl font-semibold tracking-tight mb-3">
                  {t(outcome.kind === 'ok' ? 'tickets.success_title' : 'tickets.resent_title')}
                </h2>
                <p className="text-lg text-muted-foreground mb-8 break-words">
                  {outcome.emailSent
                    ? t(outcome.kind === 'ok' ? 'tickets.success_text' : 'tickets.resent_text', { email: outcome.email })
                    : t('tickets.email_failed')}
                </p>
                {!soldOut && <Button variant="outline" onClick={reset}>{t('tickets.another')}</Button>}
              </div>
            ) : soldOut || outcome?.kind === 'full' ? (
              <div className="py-2">
                <h2 className="font-display text-3xl font-semibold tracking-tight mb-3">{t('tickets.full_title')}</h2>
                <p className="text-lg text-muted-foreground mb-8">{t('tickets.full_text')}</p>
                <Button asChild>
                  <a href="https://instagram.com/elpisworship" target="_blank" rel="noopener noreferrer"><Instagram className="h-4 w-4" aria-hidden="true" />Instagram</a>
                </Button>
              </div>
            ) : outcome?.kind === 'closed' ? (
              <p className="text-lg text-muted-foreground py-2">{t('tickets.closed_text')}</p>
            ) : (
              <form onSubmit={submit} noValidate className="space-y-6">
                {/* Honeypot: hidden from people and assistive tech, irresistible to bots. */}
                <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                  <label>Website<input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} name="website" /></label>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="t-name">{t('tickets.name')}</Label>
                  <Input id="t-name" autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} aria-invalid={fieldError === 'name'} />
                  {errorText('name')}
                </div>
                <div className="grid gap-6 sm:grid-cols-2">
                  <div className="space-y-2 min-w-0">
                    <Label htmlFor="t-email">{t('tickets.email')}</Label>
                    <Input id="t-email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" required value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={fieldError === 'email'} />
                    {errorText('email')}
                  </div>
                  <div className="space-y-2 min-w-0">
                    <Label htmlFor="t-phone">{t('tickets.phone')}</Label>
                    <Input id="t-phone" type="tel" inputMode="tel" autoComplete="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} aria-invalid={fieldError === 'phone'} placeholder="69X XXX XXXX" />
                    {errorText('phone') ?? <p className="text-xs text-muted-foreground">{t('tickets.phone_hint')}</p>}
                  </div>
                </div>

                <fieldset>
                  <legend className="text-sm font-medium mb-2">{t('tickets.who')}</legend>
                  <div className="flex items-center gap-2">
                    <Button type="button" variant="outline" size="icon" className="h-12 w-12 shrink-0" onClick={() => setGuests((g) => Math.max(1, g - 1))} disabled={guests <= 1} aria-label="−1">
                      <Minus className="h-4 w-4" />
                    </Button>
                    <div className="flex-1 h-12 flex items-center justify-center gap-2 rounded-full bg-muted font-semibold tabular-nums" aria-live="polite">
                      <Users className="h-4 w-4 text-primary-ink" aria-hidden="true" />
                      {t('tickets.people', { count: guests })}
                    </div>
                    <Button type="button" variant="outline" size="icon" className="h-12 w-12 shrink-0" onClick={() => setGuests((g) => Math.min(maxGroup, g + 1))} disabled={guests >= maxGroup} aria-label="+1">
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                  {errorText('guests')}
                </fieldset>
                {guests > 1 && (
                  <div className="space-y-2">
                    <Label htmlFor="t-guest">{t('tickets.guest_name')}</Label>
                    <Input id="t-guest" value={guestName} onChange={(e) => setGuestName(e.target.value)} maxLength={300} />
                    <p className="text-xs text-muted-foreground">{t('tickets.guest_name_hint')}</p>
                  </div>
                )}

                <div className="space-y-3 border-t border-border pt-6">
                  <label className="flex items-start gap-3 text-sm leading-snug cursor-pointer">
                    <Checkbox checked={gdpr} onCheckedChange={(v) => setGdpr(v === true)} className="mt-0.5" aria-invalid={fieldError === 'gdpr'} />
                    <span>
                      <Trans i18nKey="tickets.gdpr" components={{ privacy: <Link to="/privacy" className="underline hover:text-primary-ink" target="_blank" /> }} />
                    </span>
                  </label>
                  {errorText('gdpr')}
                  <label className="flex items-start gap-3 text-sm leading-snug cursor-pointer text-muted-foreground">
                    <Checkbox checked={newsletter} onCheckedChange={(v) => setNewsletter(v === true)} className="mt-0.5" />
                    <span>{t('tickets.newsletter')}</span>
                  </label>
                </div>

                {errorText('recaptcha')}
                {formError && <p className="text-sm text-destructive" role="alert">{formError}</p>}

                <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <TicketIcon className="h-4 w-4" aria-hidden="true" />}
                  {submitting ? t('tickets.submitting') : t('tickets.submit')}
                </Button>
              </form>
            )}
          </div>
        </div>
      </section>
    </Layout>
  );
};

export default Tickets;
