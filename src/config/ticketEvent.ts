// Single source of truth for the ticketed event. The public page (/tickets), the
// ticket page, the confirmation email, the PDF, the reminders and the admin check-in
// all read from here, so filling in the next event means editing only this file.
//
// It's imported by both the browser bundle and the Vercel functions in /api, so it
// must stay plain data: no asset imports, no secrets (those live in env vars).

export type Lang = 'en' | 'gr';
export type Localized = Record<Lang, string>;

/**
 * One time slot of the event. Each slot has its own seats and its own slug, so the
 * database counts and caps them separately (the slug is stored on every ticket).
 */
export interface TicketSession {
  /** Stored on every ticket; give each new event new slugs so counts start from zero. */
  slug: string;
  /** ISO 8601 with the venue's UTC offset, e.g. '2027-03-14T19:00:00+02:00'. */
  startsAt: string;
  endsAt: string;
  /** Number of seats (people) in this slot. */
  capacity: number;
}

export interface TicketEventConfig {
  /** false hides /tickets ("coming soon") and makes the API refuse new sign-ups. */
  enabled: boolean;
  title: Localized;
  subtitle: Localized;
  /** One or more time slots, earliest first. One email can hold one ticket across all of them. */
  sessions: TicketSession[];
  /** IANA zone used to print times in emails/PDF regardless of where the server runs. */
  timeZone: string;
  venue: {
    name: string;
    /** Street address per language; Greek on the Greek site, transliterated on the English one. */
    address: Localized;
    /** Short hint for finding the entrance, e.g. 'Next to the metro exit'. Optional. */
    landmark: Localized | null;
    mapsUrl: string;
  };
  /** Largest group one ticket can admit, the holder included. */
  maxGroupSize: number;
  /** Below this many taken seats (in a slot) the page shows "Limited seats · N seats" instead of the live count. 0 always shows the count. */
  showCountAfter: number;
  /** Full poster, shown on the page and used as the Open Graph image. Path under /public. */
  posterPath: string;
  /** Poster artwork only (no text), used as the PDF ticket background. Path under /public. Empty = plain PDF. */
  artworkPath: string;
  /** Replies to the confirmation email go here. */
  replyTo: string;
}

export const ticketEvent: TicketEventConfig = {
  enabled: false, // set to true to open sign-ups
  title: {
    en: 'Worship Night',
    gr: 'Βραδιά Λατρείας',
  },
  subtitle: {
    en: 'An evening of worship with Elpis Worship',
    gr: 'Μια βραδιά λατρείας με τους Elpis Worship',
  },
  sessions: [
    { slug: 'worship-night-2027-02-20-1800', startsAt: '2027-02-20T18:00:00+02:00', endsAt: '2027-02-20T19:30:00+02:00', capacity: 120 },
    { slug: 'worship-night-2027-02-20-2000', startsAt: '2027-02-20T20:00:00+02:00', endsAt: '2027-02-20T21:30:00+02:00', capacity: 120 },
  ],
  timeZone: 'Europe/Athens',
  venue: {
    name: '',
    address: { gr: 'Λασκαρίδου 112, Καλλιθέα', en: 'Laskaridou 112, Kallithea' },
    landmark: null, // e.g. { en: 'Entrance from the side street', gr: 'Είσοδος από τον πλαϊνό δρόμο' }
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('Λασκαρίδου 112, Καλλιθέα'),
  },
  maxGroupSize: 10,
  showCountAfter: 20,
  posterPath: '/events/worship-night/poster.jpg', // TODO: replace the logo placeholder in public/ with the real poster
  artworkPath: '/events/worship-night/artwork.jpg', // TODO: replace the placeholder with the poster image without its text
  replyTo: 'worshipelpis@gmail.com',
};

export const sessionSlugs = (): string[] => ticketEvent.sessions.map((s) => s.slug);

/** The slot a ticket belongs to. Falls back to the first slot for tickets from older configs. */
export const sessionFor = (slug: string | null | undefined): TicketSession =>
  ticketEvent.sessions.find((s) => s.slug === slug) ?? ticketEvent.sessions[0];

export const isSessionSlug = (slug: unknown): slug is string =>
  typeof slug === 'string' && ticketEvent.sessions.some((s) => s.slug === slug);

/** "Venue name, address" in the reader's language, skipping an empty name. */
export const venueLine = (lang: Lang): string => [ticketEvent.venue.name, ticketEvent.venue.address[lang]].filter(Boolean).join(', ');

export const SITE_URL = 'https://elpisworship.com';
