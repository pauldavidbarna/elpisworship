import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalendarPlus, CheckCircle2, Download, Loader2, MapPin, TicketX } from 'lucide-react';
import { Layout } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { sessionFor, ticketEvent, venueLine } from '@/config/ticketEvent';
import { eventLang, formatEventDate, formatEventTime, googleCalendarUrl, sessionTime } from '@/lib/tickets';

interface TicketData {
  code: string;
  name: string;
  guests: number;
  guestName: string | null;
  session: string;
  checkedInAt: string | null;
  qr: string;
}

function useNoIndex() {
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);
}

const Ticket = () => {
  useNoIndex();
  const { token = '' } = useParams();
  const { t, i18n } = useTranslation();
  const lang = eventLang(i18n.language);
  const [ticket, setTicket] = useState<TicketData | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'invalid'>('loading');

  useEffect(() => {
    document.title = `${t('tickets.ticket_title')} | Elpis Worship`;
  }, [t]);

  useEffect(() => {
    fetch(`/api/tickets?action=ticket&t=${encodeURIComponent(token)}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((body: (TicketData & { status: string }) | null) => {
        if (body?.status === 'ok') {
          setTicket(body);
          setState('ok');
        } else setState('invalid');
      })
      .catch(() => setState('invalid'));
  }, [token]);

  if (state === 'loading') {
    return (
      <Layout>
        <div className="min-h-[60vh] flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" aria-label="Loading" />
        </div>
      </Layout>
    );
  }

  if (state === 'invalid' || !ticket) {
    return (
      <Layout>
        <section className="container mx-auto px-4 py-20 md:py-28">
          <TicketX className="h-12 w-12 text-muted-foreground mb-6" aria-hidden="true" />
          <h1 className="font-display text-[36px] md:text-[52px] font-bold leading-[1.05] tracking-tight">{t('tickets.ticket_invalid_title')}</h1>
          <p className="mt-4 max-w-xl text-lg text-muted-foreground">{t('tickets.ticket_invalid_text')}</p>
        </section>
      </Layout>
    );
  }

  const holder = ticket.guests > 1 ? `${ticket.name} + ${ticket.guests - 1}` : ticket.name;
  const session = sessionFor(ticket.session);
  const details = [
    { label: t('tickets.date'), value: formatEventDate(session.startsAt, lang) },
    { label: t('tickets.time'), value: sessionTime(session, lang) },
    { label: t('tickets.venue'), value: venueLine(lang), extra: ticketEvent.venue.landmark?.[lang] },
  ];

  return (
    <Layout>
      <section className="py-10 md:py-16">
        <div className="container mx-auto px-4 max-w-md">
          {/* A paper ticket: artwork, holder, a tear line with notches, then the stub with the QR. */}
          <article className="overflow-hidden rounded-[28px] border border-border bg-card">
            {ticketEvent.posterPath && (
              <div className="h-36 bg-secondary overflow-hidden">
                <img src={ticketEvent.artworkPath || ticketEvent.posterPath} alt="" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
              </div>
            )}
            <div className="p-6 sm:p-8">
              <p className="text-sm font-semibold text-primary-ink">{ticketEvent.title[lang]}</p>
              <h1 className="font-display text-3xl font-bold tracking-tight mt-1 break-words">{holder}</h1>
              {ticket.guestName && <p className="text-sm text-muted-foreground mt-1 break-words">{ticket.guestName}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                {/* With two time slots the ticket's own time is the thing to get right, so it leads. */}
                {ticketEvent.sessions.length > 1 && (
                  <p className="inline-flex rounded-full bg-primary px-3 py-1 text-sm font-semibold text-primary-foreground tabular-nums">{sessionTime(session, lang)}</p>
                )}
                <p className="inline-flex rounded-full bg-muted px-3 py-1 text-sm font-medium">{t('tickets.ticket_admits', { count: ticket.guests })}</p>
              </div>

              {ticket.checkedInAt && (
                <div className="mt-4 flex items-center gap-2 rounded-2xl bg-primary/10 px-4 py-3 text-sm font-medium">
                  <CheckCircle2 className="h-4 w-4 text-primary-ink shrink-0" aria-hidden="true" />
                  {t('tickets.ticket_used', { time: formatEventTime(ticket.checkedInAt, lang) })}
                </div>
              )}

              <dl className="mt-6 border-t border-border">
                {details.map(({ label, value, extra }) => (
                  <div key={label} className="grid grid-cols-[5rem_minmax(0,1fr)] gap-3 border-b border-border py-3 text-sm">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="font-medium break-words">
                      {value}
                      {extra && <span className="block font-normal text-muted-foreground">{extra}</span>}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="relative" aria-hidden="true">
              <div className="mx-6 border-t-2 border-dashed border-border" />
              <span className="absolute -left-3 top-1/2 h-6 w-6 -translate-y-1/2 rounded-full border border-border bg-background" />
              <span className="absolute -right-3 top-1/2 h-6 w-6 -translate-y-1/2 rounded-full border border-border bg-background" />
            </div>

            <div className="flex flex-col items-center p-6 sm:p-8">
              <img src={ticket.qr} alt={`QR ${ticket.code}`} width={240} height={240} className="w-[240px] h-[240px] bg-white p-2 rounded-2xl" />
              <p className="font-mono text-xl font-bold tracking-[0.2em] mt-3">{ticket.code}</p>
              <p className="text-sm text-muted-foreground mt-1 text-center">{t('tickets.ticket_show')}</p>
            </div>
          </article>

          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <Button asChild variant="outline" size="sm">
              <a href={ticketEvent.venue.mapsUrl} target="_blank" rel="noopener noreferrer"><MapPin className="h-4 w-4" aria-hidden="true" />{t('tickets.open_map')}</a>
            </Button>
            <Button asChild variant="outline" size="sm">
              <a href={googleCalendarUrl(session, lang)} target="_blank" rel="noopener noreferrer"><CalendarPlus className="h-4 w-4" aria-hidden="true" />{t('tickets.add_calendar')}</a>
            </Button>
            <Button asChild variant="outline" size="sm">
              <a href={`/api/tickets?action=pdf&t=${encodeURIComponent(token)}`}><Download className="h-4 w-4" aria-hidden="true" />PDF</a>
            </Button>
          </div>
        </div>
      </section>
    </Layout>
  );
};

export default Ticket;
