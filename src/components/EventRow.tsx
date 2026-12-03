import { useTranslation } from 'react-i18next';
import { ArrowUpRight, Clock, MapPin } from 'lucide-react';
import type { ResourceEvent } from '@/lib/resourcesData';
import { cn } from '@/lib/utils';

// One event as a row: a date tile you can scan down the list, then title and details.
// Used on the home page and the resources page so events look the same everywhere.
export function EventRow({ event, past = false }: { event: ResourceEvent; past?: boolean }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'gr' ? 'el-GR' : 'en-US';
  const date = new Date(event.date);
  const day = date.toLocaleDateString(locale, { day: 'numeric' });
  const month = date.toLocaleDateString(locale, { month: 'short' }).replace('.', '');
  const year = date.toLocaleDateString(locale, { year: 'numeric' });
  const full = date.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <article className="flex items-start gap-4 sm:gap-6 py-5">
      <time
        dateTime={event.date}
        aria-label={full}
        className={cn(
          'flex w-16 shrink-0 flex-col items-center rounded-2xl py-2 sm:w-20',
          past ? 'bg-muted text-muted-foreground' : 'bg-primary text-primary-foreground',
        )}
      >
        <span className="text-xs font-semibold">{month}</span>
        <span className="font-display text-2xl font-bold leading-tight sm:text-3xl">{day}</span>
        <span className="text-xs opacity-80">{year}</span>
      </time>

      <div className="min-w-0 flex-1 pt-1">
        <h3 className="font-display text-lg font-semibold leading-snug break-words sm:text-xl">{event.title}</h3>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {event.location && (
            event.locationUrl ? (
              <a href={event.locationUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors underline-offset-4 hover:underline">
                <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />{event.location}
              </a>
            ) : (
              <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />{event.location}</span>
            )
          )}
          {event.times && event.times.length > 0 && (
            <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4 shrink-0" aria-hidden="true" />{event.times.join(' & ')}</span>
          )}
        </div>
        {!past && event.ticketUrl && (
          <a
            href={event.ticketUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-[background-color,transform] duration-150 hover:bg-primary/90 active:scale-[0.97]"
          >
            {t('home.free_ticket_cta')}
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </a>
        )}
      </div>
    </article>
  );
}

// A list of rows separated by hairlines, no box around each one.
export function EventList({ events, past = false }: { events: ResourceEvent[]; past?: boolean }) {
  return (
    <div className="divide-y divide-border border-y border-border">
      {events.map((event) => <EventRow key={event.id} event={event} past={past} />)}
    </div>
  );
}
