import { Fragment, useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { shortVideoTitle } from '@/lib/videos';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import logo144 from '@/assets/logo-144.png';
import { Image, Calendar, Clock, MapPin, Megaphone, LogOut, Plus, Pencil, Trash2, X, Upload, Users, LayoutTemplate, LayoutDashboard, Music, BarChart2, Link2, Check, Ticket, ChevronLeft, ChevronRight, ArrowRight, ArrowUpRight, LayoutGrid, ScanLine } from 'lucide-react';
import TicketsAdmin from '@/components/tickets/TicketsAdmin';
import { useTicketsAdmin } from '@/lib/ticketsAdmin';
import { uploadPdf, deletePdf } from '@/lib/pdfStorage';
import { uploadPhoto, deletePhoto } from '@/lib/photoStorage';
import { scheduleSave, getAnalyticsEvents, type AnalyticsEvent } from '@/lib/supabase';
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import {
  getResourcesData,
  RESOURCES_UPDATED_EVENT,
  saveResourcesData,
  nextId,
  type ResourcesData,
  type PhotoGallery,
  type ResourceEvent,
  type Announcement,
  type TeamMember,
  type Song,
} from '@/lib/resourcesData';

const ADMIN_PASSWORD = 'elpis2024';
const AUTH_KEY = 'elpis_admin_auth';
// Stay signed in on this device for 30 days, also after the app or browser is closed.
const AUTH_MS = 30 * 24 * 60 * 60 * 1000;

function readAdminAuth(): boolean {
  try {
    return Number(localStorage.getItem(AUTH_KEY)) > Date.now();
  } catch {
    return false;
  }
}

// ── Photos Admin ───────────────────────────────────────────────────────────

// Edit / delete controls that sit on top of a photo, readable on any image.
function OverlayButton({ label, onClick, danger, children }: { label: string; onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      className={cn(
        'flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-[background-color,transform] duration-150 active:scale-[0.94]',
        danger ? 'hover:bg-destructive' : 'hover:bg-black/75',
      )}
    >
      {children}
    </button>
  );
}

function PhotosAdmin({ data, onChange }: { data: ResourcesData; onChange: (d: ResourcesData) => void }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PhotoGallery | null>(null);
  const [title, setTitle] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  // Images uploaded this session — deleted from storage on Cancel to avoid orphans.
  const addedRef = useRef<string[]>([]);
  // Images that existed on open but were removed — actually deleted from storage on Save.
  const removedRef = useRef<string[]>([]);

  const openAdd = () => {
    setEditing(null); setTitle(''); setImages([]);
    addedRef.current = []; removedRef.current = [];
    setOpen(true);
  };
  const openEdit = (g: PhotoGallery) => {
    setEditing(g); setTitle(g.title); setImages([...g.images]);
    addedRef.current = []; removedRef.current = [];
    setOpen(true);
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files) return;
    setUploading(true);
    try {
      const urls = await Promise.all(Array.from(files).map((f) => uploadPhoto(f)));
      addedRef.current.push(...urls);
      setImages((prev) => [...prev, ...urls]);
    } catch (err) {
      console.error('Photo upload failed', err);
      alert(`Upload failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setUploading(false);
    }
  };

  const removeImage = (idx: number) => {
    setImages((prev) => {
      const url = prev[idx];
      const addedIdx = addedRef.current.indexOf(url);
      if (addedIdx !== -1) {
        // Was uploaded this session and never persisted — delete from storage now.
        addedRef.current.splice(addedIdx, 1);
        deletePhoto(url).catch((e) => console.error('deletePhoto failed', e));
      } else {
        // Was already in the saved gallery — defer deletion to Save.
        removedRef.current.push(url);
      }
      return prev.filter((_, i) => i !== idx);
    });
  };

  // Reorder: drag a photo onto another (mouse) or use the arrows (touch screens).
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);
  const moveImage = (from: number, to: number) => {
    if (from === to || to < 0) return;
    setImages((prev) => {
      if (to >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  };
  const endDrag = () => { setDragIdx(null); setOverIdx(null); };

  const save = () => {
    // Commit deletions for images removed from an existing gallery.
    removedRef.current.forEach((url) => {
      deletePhoto(url).catch((e) => console.error('deletePhoto failed', e));
    });
    removedRef.current = [];
    addedRef.current = [];
    const updated = editing
      ? data.photos.map((p) => p.id === editing.id ? { ...p, title, images } : p)
      : [...data.photos, { id: nextId(data.photos), title, images }];
    onChange({ ...data, photos: updated });
    setOpen(false);
  };

  const cancel = () => {
    // Roll back this session's uploads so we don't orphan storage.
    addedRef.current.forEach((url) => {
      deletePhoto(url).catch((e) => console.error('deletePhoto failed', e));
    });
    addedRef.current = [];
    removedRef.current = [];
    setOpen(false);
  };

  const remove = (id: number) => {
    const gallery = data.photos.find((p) => p.id === id);
    gallery?.images.forEach((url) => {
      deletePhoto(url).catch((e) => console.error('deletePhoto failed', e));
    });
    onChange({ ...data, photos: data.photos.filter((p) => p.id !== id) });
  };

  return (
    <>
      <div className="flex flex-wrap justify-between items-end gap-4 mb-6 pb-6 border-b border-border">
        <h2 className="font-display text-[32px] md:text-[40px] font-bold leading-none tracking-tight">Photo galleries</h2>
        <Button size="sm" onClick={openAdd}><Plus className="h-4 w-4 mr-1" /> Add gallery</Button>
      </div>
      {/* Same image-led cards as the galleries on the Resources page; tap a card to edit it */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        {data.photos.map((g) => (
          <article key={g.id} className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-muted">
            {g.images[0]
              ? <img src={g.images[0]} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
              : <div className="absolute inset-0 flex items-center justify-center"><Image className="h-8 w-8 text-muted-foreground" aria-hidden="true" /></div>}
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" aria-hidden="true" />
            <button type="button" onClick={() => openEdit(g)} className="absolute inset-0" aria-label={`Edit ${g.title}`} />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 p-4 text-white">
              <p className="font-display font-semibold leading-snug line-clamp-2">{g.title}</p>
              <p className="mt-1 text-sm text-white/75">{g.images.length} {g.images.length === 1 ? 'photo' : 'photos'}</p>
            </div>
            <div className="absolute right-2.5 top-2.5 flex gap-2">
              <OverlayButton label="Edit gallery" onClick={() => openEdit(g)}><Pencil className="h-4 w-4" /></OverlayButton>
              <OverlayButton label="Delete gallery" danger onClick={() => remove(g.id)}><Trash2 className="h-4 w-4" /></OverlayButton>
            </div>
          </article>
        ))}
      </div>

      <Dialog open={open} onOpenChange={(v) => { if (!v) cancel(); else setOpen(v); }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>{editing ? 'Edit gallery' : 'New gallery'}</DialogTitle></DialogHeader>
          <div className="space-y-5">
            <div className="space-y-2">
              <Label>Gallery title</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>

            {/* Upload zone */}
            <div
              className="border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer hover:border-primary transition-colors"
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); }}
              onDrop={(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); handleFiles(e.dataTransfer.files); } }}
            >
              <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                {uploading ? 'Processing...' : 'Click or drag & drop to add photos'}
              </p>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => handleFiles(e.target.files)}
              />
            </div>

            {/* Images grid: drag to reorder, or use the arrows. The first photo is the cover. */}
            {images.length > 0 && (
              <div className="space-y-2">
                {images.length > 1 && (
                  <p className="text-sm text-muted-foreground">
                    Drag photos to change the order, or use the arrows. The first photo is the gallery cover.
                  </p>
                )}
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {images.map((src, idx) => (
                    <div
                      key={src}
                      draggable
                      onDragStart={(e) => { setDragIdx(idx); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(idx)); }}
                      onDragOver={(e) => { if (dragIdx === null) return; e.preventDefault(); if (overIdx !== idx) setOverIdx(idx); }}
                      onDrop={(e) => { if (dragIdx === null) return; e.preventDefault(); moveImage(dragIdx, idx); endDrag(); }}
                      onDragEnd={endDrag}
                      className={cn(
                        'relative group aspect-square rounded-lg cursor-grab active:cursor-grabbing',
                        dragIdx === idx && 'opacity-40',
                        overIdx === idx && dragIdx !== null && dragIdx !== idx && 'ring-2 ring-primary ring-offset-2',
                      )}
                    >
                      <img src={src} alt={`Photo ${idx + 1}`} className="w-full h-full object-cover rounded-lg pointer-events-none" draggable={false} />
                      <span className="absolute top-1 left-1 bg-black/70 text-white text-xs font-semibold rounded-full px-2 py-0.5">
                        {idx === 0 ? 'Cover' : idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeImage(idx)}
                        aria-label={`Remove photo ${idx + 1}`}
                        className="absolute top-1 right-1 bg-black/70 text-white rounded-full p-1"
                      >
                        <X className="h-3 w-3" />
                      </button>
                      <div className="absolute bottom-1 inset-x-1 flex justify-between">
                        <button
                          type="button"
                          onClick={() => moveImage(idx, idx - 1)}
                          disabled={idx === 0}
                          aria-label={`Move photo ${idx + 1} earlier`}
                          className="bg-black/70 text-white rounded-full h-7 w-7 flex items-center justify-center disabled:invisible"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveImage(idx, idx + 1)}
                          disabled={idx === images.length - 1}
                          aria-label={`Move photo ${idx + 1} later`}
                          className="bg-black/70 text-white rounded-full h-7 w-7 flex items-center justify-center disabled:invisible"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={cancel}>Cancel</Button>
            <Button onClick={save} disabled={uploading}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ── Events Admin ───────────────────────────────────────────────────────────

function EventsAdmin({ data, onChange }: { data: ResourcesData; onChange: (d: ResourcesData) => void }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ResourceEvent | null>(null);
  const [form, setForm] = useState({ title: '', date: '', times: [''] as string[], location: '', locationUrl: '', ticketUrl: '', type: 'upcoming' as 'upcoming' | 'past' });

  const openAdd = () => { setEditing(null); setForm({ title: '', date: '', times: [''], location: '', locationUrl: '', ticketUrl: '', type: 'upcoming' }); setOpen(true); };
  const openEdit = (e: ResourceEvent) => { setEditing(e); setForm({ title: e.title, date: e.date, times: e.times && e.times.length > 0 ? e.times : [''], location: e.location, locationUrl: e.locationUrl ?? '', ticketUrl: e.ticketUrl ?? '', type: e.type }); setOpen(true); };

  const save = () => {
    const cleanedForm = { ...form, times: form.times.filter((t) => t.trim() !== '') };
    const updated = editing
      ? data.events.map((e) => e.id === editing.id ? { ...e, ...cleanedForm } : e)
      : [...data.events, { id: nextId(data.events), ...cleanedForm }];
    onChange({ ...data, events: updated });
    setOpen(false);
  };

  const remove = (id: number) => onChange({ ...data, events: data.events.filter((e) => e.id !== id) });

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const isPast = (e: ResourceEvent) => { const d = new Date(e.date); d.setHours(0, 0, 0, 0); return e.type === 'past' || d < today; };
  const upcoming = data.events.filter((e) => !isPast(e)).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const past = data.events.filter(isPast).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  // The same row as the site's event list: a date tile to scan down, then the details.
  const renderEvent = (e: ResourceEvent, isPastRow: boolean) => {
    const d = new Date(e.date);
    const valid = !Number.isNaN(d.getTime());
    return (
      <li key={e.id} className="flex items-start gap-3 px-3 py-4 sm:items-center sm:gap-4 sm:px-5">
        <span className={cn('flex w-12 shrink-0 flex-col items-center rounded-2xl py-1.5 sm:w-14', isPastRow ? 'bg-muted text-muted-foreground' : 'bg-primary text-primary-foreground')}>
          <span className="text-[11px] font-semibold">{valid ? d.toLocaleDateString('en-GB', { month: 'short' }) : '—'}</span>
          <span className="font-display text-xl font-bold leading-tight">{valid ? d.getDate() : '?'}</span>
          <span className="text-[11px] opacity-80">{valid ? d.getFullYear() : ''}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold leading-snug break-words">{e.title}</span>
          <span className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-muted-foreground">
            {e.location && <span className="inline-flex items-start gap-1.5"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />{e.location}</span>}
            {e.times && e.times.length > 0 && <span className="inline-flex items-center gap-1.5"><Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{e.times.join(' & ')}</span>}
          </span>
        </span>
        <span className="-mr-1 flex shrink-0 flex-col sm:mr-0 sm:flex-row sm:gap-1">
          <Button size="icon" variant="ghost" aria-label="Edit event" onClick={() => openEdit(e)}><Pencil className="h-4 w-4" /></Button>
          <Button size="icon" variant="ghost" aria-label="Delete event" className="text-destructive hover:text-destructive" onClick={() => remove(e.id)}><Trash2 className="h-4 w-4" /></Button>
        </span>
      </li>
    );
  };

  return (
    <>
      <div className="flex flex-wrap justify-between items-end gap-4 mb-6 pb-6 border-b border-border">
        <h2 className="font-display text-[32px] md:text-[40px] font-bold leading-none tracking-tight">Events</h2>
        <Button size="sm" onClick={openAdd}><Plus className="h-4 w-4 mr-1" /> Add</Button>
      </div>
      <div className="space-y-10">
        <div>
          <h3 className="mb-3 font-display text-xl font-semibold">Upcoming</h3>
          {upcoming.length > 0
            ? <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">{upcoming.map((e) => renderEvent(e, false))}</ul>
            : <p className="rounded-2xl border border-dashed border-border px-5 py-6 text-sm text-muted-foreground">No upcoming events. Events move to Past by themselves once their date has gone by.</p>}
        </div>
        <div>
          <h3 className="mb-3 font-display text-xl font-semibold">Past</h3>
          {past.length > 0 && <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">{past.map((e) => renderEvent(e, true))}</ul>}
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? 'Edit event' : 'New event'}</DialogTitle></DialogHeader>
          <div className="space-y-5">
            <div className="space-y-2">
              <Label>Title</Label>
              <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Date</Label>
              <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Time slots</Label>
              <div className="space-y-2">
                {form.times.map((t, i) => (
                  <div key={i} className="flex gap-2">
                    <Input
                      type="time"
                      value={t}
                      onChange={(e) => {
                        const updated = [...form.times];
                        updated[i] = e.target.value;
                        setForm({ ...form, times: updated });
                      }}
                    />
                    {form.times.length > 1 && (
                      <Button size="icon" variant="ghost" className="text-destructive shrink-0" onClick={() => setForm({ ...form, times: form.times.filter((_, j) => j !== i) })}>
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ))}
                <Button size="sm" variant="outline" onClick={() => setForm({ ...form, times: [...form.times, ''] })}>
                  <Plus className="h-4 w-4 mr-1" /> Add time slot
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Location name</Label>
              <Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="e.g. Εκκλησία Καλλιθέας" />
            </div>
            <div className="space-y-2">
              <Label>Google Maps URL <span className="text-muted-foreground text-xs">(optional)</span></Label>
              <Input value={form.locationUrl} onChange={(e) => setForm({ ...form, locationUrl: e.target.value })} placeholder="https://maps.google.com/..." />
            </div>
            <div className="space-y-2">
              <Label>Eventbrite / Ticket URL <span className="text-muted-foreground text-xs">(optional)</span></Label>
              <Input value={form.ticketUrl} onChange={(e) => setForm({ ...form, ticketUrl: e.target.value })} placeholder="https://www.eventbrite.com/e/..." />
            </div>
            <div className="space-y-2">
              <Label>Type</Label>
              <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v as 'upcoming' | 'past' })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="upcoming">Upcoming</SelectItem>
                  <SelectItem value="past">Past</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ── Announcements Admin ────────────────────────────────────────────────────

function AnnouncementsAdmin({ data, onChange }: { data: ResourcesData; onChange: (d: ResourcesData) => void }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [form, setForm] = useState({ title: '', date: '', content: '', image: '', link: '' });
  const [uploading, setUploading] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const openAdd = () => { setEditing(null); setForm({ title: '', date: new Date().toISOString().split('T')[0], content: '', image: '', link: '' }); setOpen(true); };
  const openEdit = (a: Announcement) => { setEditing(a); setForm({ title: a.title, date: a.date, content: a.content, image: a.image || '', link: a.link || '' }); setOpen(true); };

  const copyLink = (a: Announcement) => {
    const url = `${window.location.origin}/resources?announcement=${a.id}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopiedId(a.id);
      setTimeout(() => setCopiedId((id) => (id === a.id ? null : id)), 1500);
    });
  };

  const handleFile = async (files: FileList | null) => {
    if (!files?.[0]) return;
    setUploading(true);
    try {
      const url = await uploadPhoto(files[0]);
      // If the form already had a newly-uploaded image, remove it from storage.
      if (form.image) deletePhoto(form.image).catch(() => {});
      setForm((f) => ({ ...f, image: url }));
    } catch (err) {
      console.error('Announcement upload failed', err);
      alert(`Upload failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setUploading(false);
    }
  };

  const save = () => {
    // If editing and the image was replaced, delete the previous one from storage.
    if (editing && editing.image && editing.image !== form.image) {
      deletePhoto(editing.image).catch(() => {});
    }
    const updated = editing
      ? data.announcements.map((a) => a.id === editing.id ? { ...a, ...form } : a)
      : [...data.announcements, { id: nextId(data.announcements), ...form }];
    onChange({ ...data, announcements: updated });
    setOpen(false);
  };

  const remove = (id: number) => {
    const a = data.announcements.find((x) => x.id === id);
    if (a?.image) deletePhoto(a.image).catch(() => {});
    onChange({ ...data, announcements: data.announcements.filter((x) => x.id !== id) });
  };

  return (
    <>
      <div className="flex flex-wrap justify-between items-end gap-4 mb-6 pb-6 border-b border-border">
        <h2 className="font-display text-[32px] md:text-[40px] font-bold leading-none tracking-tight">Announcements</h2>
        <Button size="sm" onClick={openAdd}><Plus className="h-4 w-4 mr-1" /> Add</Button>
      </div>
      {/* Like the announcements on the Resources page: the 16:9 image, then the text */}
      <div className="grid gap-4 sm:grid-cols-2">
        {data.announcements.map((a) => (
          <article key={a.id} className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card">
            <div className="relative aspect-video bg-muted">
              {a.image
                ? <img src={a.image} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                : <div className="absolute inset-0 flex items-center justify-center"><Megaphone className="h-8 w-8 text-muted-foreground" aria-hidden="true" /></div>}
              <div className="absolute right-2.5 top-2.5 flex gap-2">
                <OverlayButton label={copiedId === a.id ? 'Link copied' : 'Copy link'} onClick={() => copyLink(a)}>
                  {copiedId === a.id ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
                </OverlayButton>
                <OverlayButton label="Edit announcement" onClick={() => openEdit(a)}><Pencil className="h-4 w-4" /></OverlayButton>
                <OverlayButton label="Delete announcement" danger onClick={() => remove(a.id)}><Trash2 className="h-4 w-4" /></OverlayButton>
              </div>
            </div>
            <button type="button" onClick={() => openEdit(a)} className="flex flex-1 flex-col p-5 text-left transition-colors hover:bg-muted/50">
              <span className="text-sm text-muted-foreground">{a.date}</span>
              <span className="mt-1 font-display text-lg font-semibold leading-snug line-clamp-2">{a.title}</span>
              <span className="mt-2 text-sm text-muted-foreground line-clamp-3">{a.content}</span>
            </button>
          </article>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? 'Edit announcement' : 'New announcement'}</DialogTitle></DialogHeader>
          <div className="space-y-5">
            <div className="space-y-2">
              <Label>Title</Label>
              <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Date</Label>
              <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Content</Label>
              <Textarea rows={4} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Link <span className="text-muted-foreground font-normal">(optional)</span></Label>
              <Input value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} placeholder="https://..." />
            </div>
            <div className="space-y-2">
              <Label>Image <span className="font-normal text-muted-foreground">(optional)</span></Label>
              {/* 16:9, the same frame the announcement gets on the site */}
              {form.image ? (
                <div className="relative aspect-video overflow-hidden rounded-2xl bg-muted">
                  <img src={form.image} alt="" className="absolute inset-0 h-full w-full object-cover" />
                  <div className="absolute right-2.5 top-2.5 flex gap-2">
                    <OverlayButton label="Change image" onClick={() => fileRef.current?.click()}><Upload className="h-4 w-4" /></OverlayButton>
                    <OverlayButton label="Remove image" danger onClick={() => setForm((f) => ({ ...f, image: '' }))}><Trash2 className="h-4 w-4" /></OverlayButton>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className="flex aspect-video w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed text-muted-foreground transition-colors hover:border-primary"
                  onClick={() => fileRef.current?.click()}
                >
                  <Upload className="mb-2 h-6 w-6" aria-hidden="true" />
                  <span className="text-sm">{uploading ? 'Processing…' : 'Add an image (16:9 works best)'}</span>
                </button>
              )}
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleFile(e.target.files)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={uploading}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ── Team Admin ─────────────────────────────────────────────────────────────

function TeamAdmin({ data, onChange }: { data: ResourcesData; onChange: (d: ResourcesData) => void }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<TeamMember | null>(null);
  const [form, setForm] = useState({ name: '', role: '', description: '', image: '', instagram: '', imagePosX: 50, imagePosY: 50 });
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<{ startX: number; startY: number; posX: number; posY: number } | null>(null);

  const openAdd = () => {
    setEditing(null);
    setForm({ name: '', role: '', description: '', image: '', instagram: '', imagePosX: 50, imagePosY: 50 });
    setOpen(true);
  };
  const openEdit = (m: TeamMember) => {
    setEditing(m);
    setForm({ name: m.name, role: m.role, description: m.description, image: m.image, instagram: m.instagram || '', imagePosX: m.imagePosX ?? 50, imagePosY: m.imagePosY ?? 50 });
    setOpen(true);
  };

  const handleFile = async (files: FileList | null) => {
    if (!files?.[0]) return;
    setUploading(true);
    try {
      const url = await uploadPhoto(files[0], 600, 0.85);
      // Replace previous newly-uploaded image, if any, to avoid orphans.
      if (form.image && form.image !== editing?.image) {
        deletePhoto(form.image).catch(() => {});
      }
      setForm((f) => ({ ...f, image: url, imagePosX: 50, imagePosY: 50 }));
    } catch (err) {
      console.error('Team photo upload failed', err);
      alert(`Upload failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setUploading(false);
    }
  };

  const onDragStart = (e: React.MouseEvent | React.TouchEvent) => {
    if (!form.image) return;
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    dragRef.current = { startX: clientX, startY: clientY, posX: form.imagePosX, posY: form.imagePosY };

    const onMove = (ev: MouseEvent | TouchEvent) => {
      if (!dragRef.current) return;
      const cx = 'touches' in ev ? ev.touches[0].clientX : ev.clientX;
      const cy = 'touches' in ev ? ev.touches[0].clientY : ev.clientY;
      const dx = cx - dragRef.current.startX;
      const dy = cy - dragRef.current.startY;
      // invert: dragging down moves the crop window up (shows more of top)
      const newX = Math.min(100, Math.max(0, dragRef.current.posX - dx * 0.5));
      const newY = Math.min(100, Math.max(0, dragRef.current.posY - dy * 0.5));
      setForm((f) => ({ ...f, imagePosX: newX, imagePosY: newY }));
    };
    const onUp = () => {
      dragRef.current = null;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('touchmove', onMove);
    window.addEventListener('touchend', onUp);
  };

  const save = () => {
    // Delete the previous image from storage if it was replaced.
    if (editing && editing.image && editing.image !== form.image) {
      deletePhoto(editing.image).catch(() => {});
    }
    const updated = editing
      ? data.team.map((m) => m.id === editing.id ? { ...m, ...form } : m)
      : [...data.team, { id: nextId(data.team), ...form }];
    onChange({ ...data, team: updated });
    setOpen(false);
    dragRef.current = null;
  };

  const remove = (id: number) => {
    const m = data.team.find((x) => x.id === id);
    if (m?.image) deletePhoto(m.image).catch(() => {});
    onChange({ ...data, team: data.team.filter((x) => x.id !== id) });
  };

  return (
    <>
      <div className="flex flex-wrap justify-between items-end gap-4 mb-6 pb-6 border-b border-border">
        <h2 className="font-display text-[32px] md:text-[40px] font-bold leading-none tracking-tight">Team</h2>
        <Button size="sm" onClick={openAdd}><Plus className="h-4 w-4 mr-1" /> Add member</Button>
      </div>
      {/* Photo-first, like the team on the About page: the portrait is the card */}
      <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 sm:gap-x-4">
        {data.team.map((m) => (
          <figure key={m.id}>
            <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-muted">
              {m.image
                ? <img src={m.image} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: `${m.imagePosX ?? 50}% ${m.imagePosY ?? 50}%` }} />
                : <div className="absolute inset-0 flex items-center justify-center text-4xl font-bold text-muted-foreground/40" aria-hidden="true">{(m.name || m.role || '?')[0]}</div>}
              <button type="button" onClick={() => openEdit(m)} className="absolute inset-0" aria-label={`Edit ${m.name || m.role}`} />
              <div className="absolute right-2.5 top-2.5 flex gap-2">
                <OverlayButton label="Edit member" onClick={() => openEdit(m)}><Pencil className="h-4 w-4" /></OverlayButton>
                <OverlayButton label="Delete member" danger onClick={() => remove(m.id)}><Trash2 className="h-4 w-4" /></OverlayButton>
              </div>
            </div>
            <figcaption className="px-1 pt-3">
              <p className="font-semibold leading-snug truncate">{m.name || <span className="font-normal italic text-muted-foreground">No name</span>}</p>
              <p className="text-sm text-muted-foreground truncate">{m.role}</p>
            </figcaption>
          </figure>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editing ? 'Edit member' : 'New member'}</DialogTitle></DialogHeader>
          <div className="space-y-5">
            {/* Photo upload + reposition */}
            <div className="space-y-2">
              <Label>Profile photo</Label>
              <div className="flex items-center gap-5">
                <div className="relative shrink-0">
                  {/* Same 4:5 frame as the team cards here and on the About page, so the framing you set is the one people see */}
                  <div
                    className={`w-32 aspect-[4/5] rounded-2xl overflow-hidden bg-muted flex items-center justify-center touch-none ${form.image ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer border-2 border-dashed hover:border-primary'} transition-colors select-none`}
                    onClick={() => !form.image && fileRef.current?.click()}
                    onMouseDown={onDragStart}
                    onTouchStart={onDragStart}
                  >
                    {form.image
                      ? <img
                          src={form.image}
                          className="w-full h-full object-cover pointer-events-none"
                          style={{ objectPosition: `${form.imagePosX}% ${form.imagePosY}%` }}
                          draggable={false}
                        />
                      : <Upload className="h-6 w-6 text-muted-foreground" />
                    }
                  </div>
                </div>
                <div className="space-y-2 text-sm text-muted-foreground">
                  <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()} disabled={uploading}>
                    <Upload className="h-4 w-4" aria-hidden="true" /> {form.image ? 'Change photo' : 'Upload photo'}
                  </Button>
                  {form.image && <p>Drag the photo to choose what shows in the frame.</p>}
                  {uploading && <p className="text-primary-ink">Processing…</p>}
                </div>
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleFile(e.target.files)} />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Name</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Maria" />
            </div>
            <div className="space-y-2">
              <Label>Instrument / Role</Label>
              <Input value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} placeholder="e.g. Guitar & Vocals" />
            </div>
            <div className="space-y-2">
              <Label>Description <span className="font-normal text-muted-foreground">(optional)</span></Label>
              <Textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="A few words about this member..." />
            </div>
            <div className="space-y-2">
              <Label>Instagram <span className="font-normal text-muted-foreground">(optional)</span></Label>
              <div className="relative">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true">@</span>
                <Input className="pl-9" autoCapitalize="none" autoCorrect="off" value={form.instagram} onChange={(e) => setForm({ ...form, instagram: e.target.value })} placeholder="username" />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={uploading}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ── Dashboard ──────────────────────────────────────────────────────────────

function Dashboard({ onNavigate, data }: { onNavigate: (tab: string) => void; data: ResourcesData }) {
  const shortcuts = [
    { value: 'hero',          label: 'Hero',          icon: LayoutTemplate, desc: 'Photos in the home page carousel' },
    { value: 'events',        label: 'Events',        icon: Calendar,       desc: 'Upcoming and past events' },
    { value: 'tickets',       label: 'Tickets',       icon: Ticket,         desc: 'Reservations, guests and check-in' },
    { value: 'announcements', label: 'Announcements', icon: Megaphone,      desc: 'News and posters' },
    { value: 'photos',        label: 'Photos',        icon: Image,          desc: 'Galleries on the Resources page' },
    { value: 'team',          label: 'Team',          icon: Users,          desc: 'Band members on the About page' },
    { value: 'songs',         label: 'Lyrics',        icon: Music,          desc: 'Songs with lyrics and chords PDFs' },
    { value: 'analytics',     label: 'Analytics',     icon: BarChart2,      desc: 'What people play, view and download' },
  ];

  const stats = [
    // Same rule as the Events section and the site: a date in the past makes it past, whatever its type says.
    { label: 'Upcoming events', value: data.events.filter((e) => e.type !== 'past' && new Date(e.date).setHours(0, 0, 0, 0) >= new Date().setHours(0, 0, 0, 0)).length, tab: 'events' },
    { label: 'Photos',          value: data.photos.reduce((acc, g) => acc + g.images.length, 0), tab: 'photos' },
    { label: 'Songs',           value: (data.songs ?? []).length, tab: 'songs' },
    { label: 'Hero images',     value: data.heroImages.length, tab: 'hero' },
  ];

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  return (
    <div>
      {/* Greeting, in the same voice as the site's page titles */}
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-border pb-8">
        <div>
          <h1 className="font-display text-[40px] md:text-[56px] font-bold leading-[1.05] tracking-tight">{greeting}</h1>
          <p className="mt-3 max-w-xl text-lg text-muted-foreground">Everything you change here is saved automatically and shows on the website right away.</p>
        </div>
        <Button asChild variant="outline">
          <a href="/" target="_blank" rel="noopener noreferrer">View site <ArrowUpRight className="h-4 w-4" aria-hidden="true" /></a>
        </Button>
      </div>

      {/* At a glance: each number opens its section */}
      <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(({ label, value, tab }) => (
          <button
            key={label}
            type="button"
            onClick={() => onNavigate(tab)}
            className="rounded-2xl border border-border bg-card p-5 text-left transition-[border-color,transform] duration-150 hover:border-foreground/25 active:scale-[0.98]"
          >
            <p className="font-display text-4xl font-bold tabular-nums">{value}</p>
            <p className="mt-1 text-sm text-muted-foreground">{label}</p>
          </button>
        ))}
      </div>

      {/* Sections as one list of rows, like the event list on the site */}
      <h2 className="mt-12 mb-4 font-display text-2xl font-semibold tracking-tight">Sections</h2>
      <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
        {shortcuts.map(({ value, label, icon: Icon, desc }) => (
          <li key={value}>
            <button
              type="button"
              onClick={() => onNavigate(value)}
              className="group flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-muted/60"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-primary-ink transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{label}</span>
                <span className="block text-sm text-muted-foreground">{desc}</span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ── Hero Admin ─────────────────────────────────────────────────────────────

function HeroAdmin({ data, onChange }: { data: ResourcesData; onChange: (d: ResourcesData) => void }) {
  const [uploading, setUploading] = useState(false);
  const [previewIdx, setPreviewIdx] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFiles = async (files: FileList | null) => {
    if (!files) return;
    setUploading(true);
    try {
      const uploaded = await Promise.all(
        Array.from(files).map(async (f) => ({ src: await uploadPhoto(f, 1920, 0.9), posY: 50, enabled: true }))
      );
      const newImages = [...data.heroImages, ...uploaded];
      onChange({ ...data, heroImages: newImages });
      setPreviewIdx(newImages.length - 1);
    } catch (err) {
      console.error('Hero upload failed', err);
      alert(`Upload failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setUploading(false);
    }
  };

  const toggleEnabled = (idx: number) => {
    const imgs = data.heroImages.map((img, i) => i === idx ? { ...img, enabled: !img.enabled } : img);
    onChange({ ...data, heroImages: imgs });
  };

  const remove = (idx: number) => {
    const removed = data.heroImages[idx];
    if (removed) deletePhoto(removed.src).catch((e) => console.error('deletePhoto failed', e));
    onChange({ ...data, heroImages: data.heroImages.filter((_, i) => i !== idx) });
    setPreviewIdx(null);
  };

  const moveUp = (idx: number) => {
    if (idx === 0) return;
    const imgs = [...data.heroImages];
    [imgs[idx - 1], imgs[idx]] = [imgs[idx], imgs[idx - 1]];
    onChange({ ...data, heroImages: imgs });
    setPreviewIdx(idx - 1);
  };

  const moveDown = (idx: number) => {
    if (idx === data.heroImages.length - 1) return;
    const imgs = [...data.heroImages];
    [imgs[idx], imgs[idx + 1]] = [imgs[idx + 1], imgs[idx]];
    onChange({ ...data, heroImages: imgs });
    setPreviewIdx(idx + 1);
  };

  const setPosY = (idx: number, posY: number) => {
    const imgs = data.heroImages.map((img, i) => i === idx ? { ...img, posY } : img);
    onChange({ ...data, heroImages: imgs });
  };

  const previewImage = previewIdx !== null ? data.heroImages[previewIdx] : null;

  return (
    <>
      <div className="flex flex-wrap justify-between items-end gap-4 mb-6 pb-6 border-b border-border">
        <h2 className="font-display text-[32px] md:text-[40px] font-bold leading-none tracking-tight">Hero</h2>
        <Button size="sm" onClick={() => fileRef.current?.click()} disabled={uploading}>
          <Plus className="h-4 w-4 mr-1" /> {uploading ? 'Processing...' : 'Add photos'}
        </Button>
        <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => handleFiles(e.target.files)} />
      </div>

      {/* Hero Preview */}
      {previewImage && (
        <div className="mb-6">
          <p className="text-sm font-medium mb-2 text-muted-foreground">Framing for image {(previewIdx ?? 0) + 1}</p>
          <div className="relative w-full rounded-[28px] overflow-hidden" style={{ aspectRatio: '16/7' }}>
            <img
              src={previewImage.src}
              className="absolute inset-0 w-full h-full object-cover"
              style={{ objectPosition: `50% ${previewImage.posY}%` }}
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/40 to-black/60" />
            <div className="absolute inset-0 flex flex-col items-center justify-center text-white text-center px-4">
              <p className="font-black text-2xl md:text-4xl tracking-tight mb-2">Made to Worship</p>
              <p className="text-sm md:text-base text-white/80">Bringing hope through Christian music in Greece</p>
            </div>
          </div>
          {/* Position slider */}
          <div className="mt-3 flex items-center gap-3">
            <span className="text-xs text-muted-foreground w-12">Top</span>
            <input
              type="range"
              min={0}
              max={100}
              value={previewImage.posY}
              onChange={(e) => setPosY(previewIdx!, Number(e.target.value))}
              className="flex-1 accent-primary"
            />
            <span className="text-xs text-muted-foreground w-14 text-right">Bottom</span>
          </div>
        </div>
      )}

      {data.heroImages.length === 0 && (
        <div
          className="border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer hover:border-primary transition-colors"
          onClick={() => fileRef.current?.click()}
        >
          <Upload className="h-10 w-10 mx-auto mb-3 text-muted-foreground" />
          <p className="text-muted-foreground">Click to add the first hero image</p>
          <p className="text-xs text-muted-foreground mt-1">Will be displayed as a slideshow on the home page</p>
        </div>
      )}

      {data.heroImages.length > 0 && (
        <p className="mb-4 text-sm text-muted-foreground">Tap an image to adjust its framing. The slideshow plays them in this order; hidden ones are skipped.</p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {data.heroImages.map((img, idx) => (
          <article
            key={idx}
            className={cn('overflow-hidden rounded-2xl border bg-card transition-[border-color,box-shadow]', previewIdx === idx ? 'border-primary ring-2 ring-primary' : 'border-border')}
          >
            <button
              type="button"
              onClick={() => setPreviewIdx(previewIdx === idx ? null : idx)}
              aria-pressed={previewIdx === idx}
              aria-label={`Adjust image ${idx + 1}`}
              className="relative block aspect-video w-full bg-muted"
            >
              <img src={img.src} alt="" loading="lazy" className={cn('absolute inset-0 h-full w-full object-cover transition-[opacity,filter]', !img.enabled && 'opacity-40 grayscale')} style={{ objectPosition: `50% ${img.posY}%` }} />
              <span className="absolute left-2.5 top-2.5 flex h-7 min-w-7 items-center justify-center rounded-full bg-black/60 px-2 text-sm font-semibold text-white tabular-nums">{idx + 1}</span>
              {!img.enabled && <span className="absolute right-2.5 top-2.5 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white">Hidden</span>}
            </button>
            <div className="flex items-center gap-1 p-2.5">
              <Button size="sm" variant={img.enabled ? 'outline' : 'default'} onClick={() => toggleEnabled(idx)}>
                {img.enabled ? 'Hide' : 'Show'}
              </Button>
              <span className="flex-1" />
              <Button size="icon" variant="ghost" aria-label="Move earlier" onClick={() => moveUp(idx)} disabled={idx === 0}><ChevronLeft className="h-4 w-4" /></Button>
              <Button size="icon" variant="ghost" aria-label="Move later" onClick={() => moveDown(idx)} disabled={idx === data.heroImages.length - 1}><ChevronRight className="h-4 w-4" /></Button>
              <Button size="icon" variant="ghost" aria-label="Delete image" className="text-destructive hover:text-destructive" onClick={() => remove(idx)}><Trash2 className="h-4 w-4" /></Button>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}

// ── Songs Admin ────────────────────────────────────────────────────────────

function SongsAdmin({ data, onChange }: { data: ResourcesData; onChange: (d: ResourcesData) => void }) {
  const songs = data.songs ?? [];
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Song | null>(null);
  const [draftId, setDraftId] = useState(1);
  const [title, setTitle] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [lyricsPdfKey, setLyricsPdfKey] = useState<string | undefined>();
  const [chordsPdfKey, setChordsPdfKey] = useState<string | undefined>();
  const [uploadingLyrics, setUploadingLyrics] = useState(false);
  const [uploadingChords, setUploadingChords] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const lyricsRef = useRef<HTMLInputElement>(null);
  const chordsRef = useRef<HTMLInputElement>(null);

  const openAdd = () => {
    const newId = songs.length > 0 ? Math.max(...songs.map((s) => s.id)) + 1 : 1;
    setDraftId(newId);
    setEditing(null); setTitle(''); setTitleEn(''); setLyricsPdfKey(undefined); setChordsPdfKey(undefined);
    setOpen(true);
  };

  const openEdit = (s: Song) => {
    setDraftId(s.id);
    setEditing(s); setTitle(s.title); setTitleEn(s.titleEn ?? ''); setLyricsPdfKey(s.lyricsPdfKey); setChordsPdfKey(s.chordsPdfKey);
    setOpen(true);
  };

  const save = () => {
    if (!title.trim()) return;
    if (editing) {
      // Replaced PDFs get a new key on upload, so drop the old files from storage.
      if (editing.lyricsPdfKey && editing.lyricsPdfKey !== lyricsPdfKey) deletePdf(editing.lyricsPdfKey);
      if (editing.chordsPdfKey && editing.chordsPdfKey !== chordsPdfKey) deletePdf(editing.chordsPdfKey);
      onChange({ ...data, songs: songs.map((s) => s.id === editing.id ? { ...s, title, titleEn: titleEn || undefined, lyricsPdfKey, chordsPdfKey } : s) });
    } else {
      onChange({ ...data, songs: [...songs, { id: draftId, title, titleEn: titleEn || undefined, lyricsPdfKey, chordsPdfKey }] });
    }
    setOpen(false);
  };

  const remove = async (s: Song) => {
    if (!window.confirm(`Delete "${s.title}"? This also removes its PDFs.`)) return;
    if (s.lyricsPdfKey) await deletePdf(s.lyricsPdfKey);
    if (s.chordsPdfKey) await deletePdf(s.chordsPdfKey);
    onChange({ ...data, songs: songs.filter((x) => x.id !== s.id) });
  };

  const handlePdf = async (file: File, type: 'lyrics' | 'chords') => {
    // Unique key per upload: reusing the same key keeps the same public URL,
    // and the CDN/browser cache would keep serving the old PDF.
    const key = `${draftId}-${type}-${Date.now()}.pdf`;
    setUploadError(null);
    if (type === 'lyrics') {
      setUploadingLyrics(true);
      try { await uploadPdf(file, key); setLyricsPdfKey(key); }
      catch (e) { setUploadError(String(e)); }
      finally { setUploadingLyrics(false); }
    } else {
      setUploadingChords(true);
      try { await uploadPdf(file, key); setChordsPdfKey(key); }
      catch (e) { setUploadError(String(e)); }
      finally { setUploadingChords(false); }
    }
  };

  return (
    <>
      <div className="flex flex-wrap justify-between items-end gap-4 mb-6 pb-6 border-b border-border">
        <h2 className="font-display text-[32px] md:text-[40px] font-bold leading-none tracking-tight">Lyrics</h2>
        <Button size="sm" onClick={openAdd}><Plus className="h-4 w-4 mr-1" /> Add song</Button>
      </div>

      {songs.length === 0 && (
        <div className="border-2 border-dashed rounded-2xl p-12 text-center text-muted-foreground">
          <Music className="h-10 w-10 mx-auto mb-3 opacity-30" />
          <p>No songs added yet</p>
        </div>
      )}

      {/* One list of rows, like the song list on the Lyrics page */}
      <ul className={cn('divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card', songs.length === 0 && 'hidden')}>
        {songs.map((s) => (
          <li key={s.id}>
            <div className="flex items-center gap-4 px-4 py-3.5 sm:px-5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-primary-ink"><Music className="h-4 w-4" aria-hidden="true" /></span>
              <div className="flex-1 min-w-0">
                <p className="font-semibold truncate">{s.title}</p>
                {s.titleEn && <p className="text-sm text-muted-foreground truncate">{s.titleEn}</p>}
                <div className="flex gap-2 mt-1.5">
                  <span className={`text-xs px-2 py-0.5 rounded-full border ${s.lyricsPdfKey ? 'border-primary text-primary-ink' : 'border-muted-foreground/30 text-muted-foreground'}`}>
                    Lyrics {s.lyricsPdfKey ? '✓' : '—'}
                  </span>
                  <span className={`text-xs px-2 py-0.5 rounded-full border ${s.chordsPdfKey ? 'border-primary text-primary-ink' : 'border-muted-foreground/30 text-muted-foreground'}`}>
                    Chords {s.chordsPdfKey ? '✓' : '—'}
                  </span>
                </div>
              </div>
              <div className="flex gap-1 shrink-0">
                <Button size="icon" variant="ghost" aria-label="Edit song" onClick={() => openEdit(s)}><Pencil className="h-4 w-4" /></Button>
                <Button size="icon" variant="ghost" aria-label="Delete song" className="text-destructive hover:text-destructive" onClick={() => remove(s)}><Trash2 className="h-4 w-4" /></Button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit song' : 'Add song'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-5 py-2">
            <div className="space-y-2">
              <Label>Greek title</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Εκπληκτική Χάρη" />
            </div>
            <div className="space-y-2">
              <Label>English title <span className="text-muted-foreground font-normal">(optional)</span></Label>
              <Input value={titleEn} onChange={(e) => setTitleEn(e.target.value)} placeholder="ex: Amazing Grace" />
            </div>

            {/* Lyrics PDF */}
            <div className="space-y-2">
              <Label>PDF Lyrics</Label>
              <div className="flex items-center gap-3">
                <div className={`flex-1 text-sm px-3 py-2 rounded-xl border ${lyricsPdfKey ? 'border-primary/50 text-primary-ink bg-primary/5' : 'border-dashed text-muted-foreground'}`}>
                  {lyricsPdfKey ? `${draftId}-lyrics.pdf ✓` : 'No file uploaded'}
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={uploadingLyrics}
                  onClick={() => lyricsRef.current?.click()}
                >
                  {uploadingLyrics ? 'Uploading...' : <><Upload className="h-3 w-3 mr-1" /> Upload</>}
                </Button>
                <input ref={lyricsRef} type="file" accept="application/pdf" className="hidden"
                  onChange={(e) => { if (e.target.files?.[0]) handlePdf(e.target.files[0], 'lyrics'); e.target.value = ''; }}
                />
              </div>
            </div>

            {/* Chords PDF */}
            <div className="space-y-2">
              <Label>PDF Lyrics + Chords</Label>
              <div className="flex items-center gap-3">
                <div className={`flex-1 text-sm px-3 py-2 rounded-xl border ${chordsPdfKey ? 'border-primary/50 text-primary-ink bg-primary/5' : 'border-dashed text-muted-foreground'}`}>
                  {chordsPdfKey ? `${draftId}-chords.pdf ✓` : 'No file uploaded'}
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={uploadingChords}
                  onClick={() => chordsRef.current?.click()}
                >
                  {uploadingChords ? 'Uploading...' : <><Upload className="h-3 w-3 mr-1" /> Upload</>}
                </Button>
                <input ref={chordsRef} type="file" accept="application/pdf" className="hidden"
                  onChange={(e) => { if (e.target.files?.[0]) handlePdf(e.target.files[0], 'chords'); e.target.value = ''; }}
                />
              </div>
            </div>

            {uploadError && (
              <p className="text-xs text-destructive bg-destructive/10 rounded-xl p-3 font-mono break-all">{uploadError}</p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={!title.trim() || uploadingLyrics || uploadingChords}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ── Analytics Admin ────────────────────────────────────────────────────────

const EVENT_LABELS: Record<string, string> = {
  song_view:    'Song viewed',
  pdf_download: 'PDF downloaded',
  song_play:    'Song played (YouTube)',
  video_play:   'Video played',
  photo_view:   'Photo viewed',
  tab_view:     'Tab navigation',
  announcement_view: 'Announcement viewed',
};

function AnalyticsAdmin() {
  const [events, setEvents] = useState<AnalyticsEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getAnalyticsEvents(500).then(setEvents).catch((e) => setError(String(e))).finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-20 text-destructive">
        <BarChart2 className="h-12 w-12 mx-auto mb-3 opacity-30" />
        <p className="font-medium">Analytics error</p>
        <p className="text-xs mt-1 font-mono break-all max-w-md mx-auto">{error}</p>
      </div>
    );
  }

  if (events.length === 0) {
    return (
      <div className="text-center py-20 text-muted-foreground">
        <BarChart2 className="h-12 w-12 mx-auto mb-3 opacity-30" />
        <p className="font-medium">No analytics events yet</p>
        <p className="text-xs mt-1">Events will appear here as users interact with the site.</p>
      </div>
    );
  }

  // Count by event type
  const byType: Record<string, number> = {};
  for (const e of events) byType[e.event_name] = (byType[e.event_name] ?? 0) + 1;
  const maxCount = Math.max(...Object.values(byType));

  // Top songs (across song_view + pdf_download + song_play)
  const songCounts: Record<string, number> = {};
  for (const e of events) {
    const title = e.params?.song_title as string | undefined;
    if (title) songCounts[title] = (songCounts[title] ?? 0) + 1;
  }

  // Top videos
  const videoCounts: Record<string, number> = {};
  for (const e of events.filter((e) => e.event_name === 'video_play')) {
    const title = e.params?.video_title as string | undefined;
    if (title) videoCounts[title] = (videoCounts[title] ?? 0) + 1;
  }

  const topSongs = Object.entries(songCounts).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const topVideos = Object.entries(videoCounts).sort((a, b) => b[1] - a[1]).slice(0, 10);

  const oldest = events.length ? new Date(events[events.length - 1].created_at) : null;
  const ranked = (rows: [string, number][], clean: (t: string) => string = (t) => t) => (
    <ol className="divide-y divide-border">
      {rows.map(([title, count], i) => (
        <li key={title} className="flex items-center gap-3 px-5 py-3 text-sm">
          <span className="w-5 shrink-0 text-right tabular-nums text-muted-foreground">{i + 1}</span>
          <span className="min-w-0 flex-1 truncate">{clean(title)}</span>
          <span className="shrink-0 font-semibold tabular-nums">{count}</span>
        </li>
      ))}
    </ol>
  );

  return (
    <div>
      <div className="mb-8 border-b border-border pb-6">
        <h2 className="font-display text-[32px] md:text-[40px] font-bold leading-none tracking-tight">Analytics</h2>
        <p className="mt-3 text-muted-foreground">
          The last {events.length} things people did on the site{oldest ? `, since ${oldest.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}.
        </p>
      </div>

      {/* At a glance */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          { label: 'Songs viewed',    value: byType['song_view']    ?? 0 },
          { label: 'Songs played',    value: byType['song_play']    ?? 0 },
          { label: 'Videos played',   value: byType['video_play']   ?? 0 },
          { label: 'Photos viewed',   value: byType['photo_view']   ?? 0 },
          { label: 'PDFs downloaded', value: byType['pdf_download'] ?? 0 },
        ].map(({ label, value }) => (
          <div key={label} className="rounded-2xl border border-border bg-card p-5">
            <p className="font-display text-4xl font-bold tabular-nums">{value}</p>
            <p className="mt-1 text-sm text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>

      {/* Events by type */}
      <h3 className="mt-12 mb-4 font-display text-2xl font-semibold tracking-tight">By type</h3>
      <div className="space-y-4 rounded-2xl border border-border bg-card p-5">
        {Object.entries(byType).sort((a, b) => b[1] - a[1]).map(([name, count]) => (
          <div key={name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 sm:grid-cols-[11rem_minmax(0,1fr)_3rem]">
            <span className="truncate text-sm">{EVENT_LABELS[name] ?? name}</span>
            <span className="text-right text-sm font-semibold tabular-nums sm:order-last">{count}</span>
            <span className="col-span-2 block h-2 overflow-hidden rounded-full bg-muted sm:col-span-1">
              {/* scaleX, not width: the bar is drawn on the compositor */}
              <span className="block h-full w-full origin-left rounded-full bg-primary" style={{ transform: `scaleX(${count / maxCount})` }} />
            </span>
          </div>
        ))}
      </div>

      {(topSongs.length > 0 || topVideos.length > 0) && (
        <div className="mt-12 grid gap-8 lg:grid-cols-2">
          {topSongs.length > 0 && (
            <section>
              <h3 className="mb-4 font-display text-2xl font-semibold tracking-tight">Top songs</h3>
              <div className="overflow-hidden rounded-2xl border border-border bg-card">{ranked(topSongs)}</div>
            </section>
          )}
          {topVideos.length > 0 && (
            <section>
              <h3 className="mb-4 font-display text-2xl font-semibold tracking-tight">Top videos</h3>
              <div className="overflow-hidden rounded-2xl border border-border bg-card">{ranked(topVideos, shortVideoTitle)}</div>
            </section>
          )}
        </div>
      )}

      {/* Recent activity */}
      <h3 className="mt-12 mb-4 font-display text-2xl font-semibold tracking-tight">Recent activity</h3>
      <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
        {events.slice(0, 30).map((e) => {
          const detail =
            (e.params?.song_title as string) ||
            (e.params?.video_title as string) ||
            (e.params?.gallery_title as string) ||
            (e.params?.tab_name as string) || '';
          return (
            <li key={e.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
              <span className="min-w-0">
                <span className="block font-medium">{EVENT_LABELS[e.event_name] ?? e.event_name}</span>
                {detail && <span className="block truncate text-muted-foreground">{shortVideoTitle(detail)}</span>}
              </span>
              <time dateTime={e.created_at} className="shrink-0 text-xs tabular-nums text-muted-foreground">
                {new Date(e.created_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
              </time>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ── Main Admin ─────────────────────────────────────────────────────────────

// ── Mobile navigation ─────────────────────────────────────────────────────
// A tab bar like a phone app: four fixed sections and "More", which opens a bottom
// sheet with every section, the door check-in and the way out. Nothing scrolls sideways.
const MOBILE_PRIMARY = ['dashboard', 'events', 'tickets', 'photos'];

type NavItem = { value: string; label: string; icon: React.ComponentType<{ className?: string }> };

function MobileNav({ items, active, onSelect, onSignOut }: {
  items: NavItem[];
  active: string;
  onSelect: (tab: string) => void;
  onSignOut: () => void;
}) {
  const [open, setOpen] = useState(false);
  const primary = MOBILE_PRIMARY.map((v) => items.find((i) => i.value === v)!).filter(Boolean);
  const inMore = !MOBILE_PRIMARY.includes(active);
  const activeItem = items.find((i) => i.value === active);
  const choose = (tab: string) => { onSelect(tab); setOpen(false); };

  const tabClass = (on: boolean) => cn('flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-full py-1 text-[10px] font-medium transition-colors', on ? 'text-foreground' : 'text-muted-foreground');
  const pill = (on: boolean) => cn('flex h-7 w-11 items-center justify-center rounded-full transition-colors', on && 'bg-primary text-primary-foreground');

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      {/* Floating, inset from the edges and lifted off the bottom, so the end tabs clear a phone's rounded corners */}
      <nav aria-label="Admin sections" className="fixed inset-x-5 bottom-[calc(1.25rem+env(safe-area-inset-bottom,0px))] z-40 mx-auto flex max-w-[400px] rounded-full border border-border bg-background/95 p-1 shadow-lg backdrop-blur md:hidden">
        {primary.map(({ value, label, icon: Icon }) => (
          <button key={value} type="button" onClick={() => onSelect(value)} aria-current={active === value ? 'page' : undefined} className={tabClass(active === value)}>
            <span className={pill(active === value)}><Icon className="h-5 w-5" /></span>
            {label}
          </button>
        ))}
        <DialogPrimitive.Trigger asChild>
          <button type="button" className={tabClass(inMore)} aria-current={inMore ? 'page' : undefined}>
            <span className={pill(inMore)}>
              {inMore && activeItem ? <activeItem.icon className="h-5 w-5" /> : <LayoutGrid className="h-5 w-5" />}
            </span>
            {inMore && activeItem ? activeItem.label : 'More'}
          </button>
        </DialogPrimitive.Trigger>
      </nav>

      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 motion-reduce:animate-none md:hidden" />
        <DialogPrimitive.Content
          className="fixed inset-x-0 bottom-0 z-50 rounded-t-[28px] border-t border-border bg-background px-4 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] duration-200 data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom motion-reduce:animate-none md:hidden"
        >
          <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-muted" aria-hidden="true" />
          <DialogPrimitive.Title className="px-1 font-display text-2xl font-bold tracking-tight">All sections</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">Choose a section of the admin to open.</DialogPrimitive.Description>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {items.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                onClick={() => choose(value)}
                aria-current={active === value ? 'page' : undefined}
                className={cn(
                  'flex flex-col items-center gap-2 rounded-2xl border px-2 py-4 text-sm font-medium transition-[background-color,border-color,transform] duration-150 active:scale-[0.97]',
                  active === value ? 'border-primary bg-primary/10' : 'border-border hover:bg-muted',
                )}
              >
                <Icon className="h-5 w-5 text-primary-ink" />
                {label}
              </button>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button asChild variant="outline"><a href="/admin/check-in"><ScanLine className="h-4 w-4" aria-hidden="true" /> Check-in</a></Button>
            <Button asChild variant="outline"><a href="/" target="_blank" rel="noopener noreferrer">View site <ArrowUpRight className="h-4 w-4" aria-hidden="true" /></a></Button>
          </div>
          <Button variant="ghost" className="mt-2 w-full text-muted-foreground" onClick={() => { setOpen(false); onSignOut(); }}>
            <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
          </Button>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

const Admin = () => {
  const [authed, setAuthed] = useState(readAdminAuth);
  const { login: signInTickets, logout: signOutTickets } = useTicketsAdmin();
  const [signingIn, setSigningIn] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [data, setData] = useState<ResourcesData>(getResourcesData);
  // The open section lives in the URL (/admin?tab=tickets), so a home-screen shortcut or
  // bookmark saved on a section opens that section, and reloading keeps you where you were.
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'dashboard';
  const setActiveTab = (tab: string) => {
    setSearchParams(tab === 'dashboard' ? {} : { tab }, { replace: true });
    window.scrollTo(0, 0);
  };

  // Only save what was edited here: the data as it stood at login is skipped, so a stale
  // browser copy never overwrites newer content in Supabase.
  const savedRef = useRef<ResourcesData | null>(null);
  const editedRef = useRef(false);
  useEffect(() => {
    if (!authed) return;
    if (savedRef.current === null) { savedRef.current = data; return; }
    if (savedRef.current === data) return;
    savedRef.current = data;
    editedRef.current = true;
    saveResourcesData(data);
    scheduleSave(data, (err) => {
      toast({ title: 'Not saved', description: `Changes will retry with your next edit. ${err.message}`, variant: 'destructive' });
    });
  }, [data, authed]);

  // Supabase may answer after the editor opened. Take its data as long as nothing has been
  // edited yet, so the first edit starts from the real content.
  useEffect(() => {
    const refresh = () => {
      if (editedRef.current) return;
      const fresh = getResourcesData();
      savedRef.current = fresh;
      setData(fresh);
    };
    window.addEventListener(RESOURCES_UPDATED_EVENT, refresh);
    return () => window.removeEventListener(RESOURCES_UPDATED_EVENT, refresh);
  }, []);

  // One sign-in for everything: the same password also gets the server-signed session for
  // Tickets and the door check-in, so they don't ask again.
  const login = async () => {
    if (!password || signingIn) return;
    setSigningIn(true);
    setError('');
    let ticketsOk = false;
    try {
      await signInTickets('admin', password);
      ticketsOk = true;
    } catch { /* wrong for tickets, or tickets closed to this password: the site admin may still open */ }
    setSigningIn(false);
    if (password === ADMIN_PASSWORD || ticketsOk) {
      try { localStorage.setItem(AUTH_KEY, String(Date.now() + AUTH_MS)); } catch { /* this visit only */ }
      setAuthed(true);
      setPassword('');
    } else {
      setError('Incorrect password');
    }
  };

  const logout = () => {
    try { localStorage.removeItem(AUTH_KEY); sessionStorage.removeItem(AUTH_KEY); } catch { /* ignore */ }
    signOutTickets();
    setAuthed(false);
    setPassword('');
  };

  if (!authed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="w-full max-w-sm">
          <img src={logo144} alt="" width={56} height={56} className="h-14 w-14" />
          <h1 className="mt-6 font-display text-[36px] font-bold leading-tight tracking-tight">Admin</h1>
          <p className="mt-2 text-muted-foreground">Sign in to edit the Elpis Worship website.</p>
          <form className="mt-8 space-y-4" onSubmit={(e) => { e.preventDefault(); login(); }}>
            <div className="space-y-2">
              <Label htmlFor="admin-pw">Password</Label>
              <Input
                id="admin-pw"
                autoComplete="current-password"
                autoFocus
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
            <Button type="submit" size="lg" className="w-full" disabled={signingIn || !password}>{signingIn ? 'Signing in…' : 'Sign in'}</Button>
          </form>
          <a href="/" className="mt-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Back to the site
          </a>
        </div>
      </div>
    );
  }

  const navItems = [
    { value: 'dashboard',     label: 'Dashboard',     icon: LayoutDashboard, dividerAfter: true },
    { value: 'analytics',     label: 'Analytics',     icon: BarChart2,      dividerAfter: true },
    { value: 'hero',          label: 'Hero',          icon: LayoutTemplate },
    { value: 'team',          label: 'Team',          icon: Users },
    { value: 'photos',        label: 'Photos',        icon: Image },
    { value: 'events',        label: 'Events',        icon: Calendar },
    { value: 'tickets',       label: 'Tickets',       icon: Ticket },
    { value: 'announcements', label: 'Announcements', icon: Megaphone },
    { value: 'songs',         label: 'Lyrics',        icon: Music },
  ];

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':     return <Dashboard onNavigate={setActiveTab} data={data} />;
      case 'analytics':     return <AnalyticsAdmin />;
      case 'hero':          return <HeroAdmin data={data} onChange={setData} />;
      case 'team':          return <TeamAdmin data={data} onChange={setData} />;
      case 'photos':        return <PhotosAdmin data={data} onChange={setData} />;
      case 'events':        return <EventsAdmin data={data} onChange={setData} />;
      case 'tickets':       return <TicketsAdmin />;
      case 'announcements': return <AnnouncementsAdmin data={data} onChange={setData} />;
      case 'songs':         return <SongsAdmin data={data} onChange={setData} />;
      default:              return null;
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Top bar: the site's logo and name, a way back to the site, sign out */}
      <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-background/90 px-4 backdrop-blur md:px-6">
        <a href="/" className="flex items-center gap-3" aria-label="Elpis Worship website">
          <img src={logo144} alt="" width={36} height={36} className="h-9 w-9" />
          <span className="leading-tight">
            <span className="block font-display font-semibold">Elpis Worship</span>
            <span className="block text-xs text-muted-foreground">Admin</span>
          </span>
        </a>
        <Button variant="outline" size="sm" onClick={logout} className="hidden md:inline-flex">
          <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
        </Button>
      </header>

      <div className="flex flex-1">
        {/* Sidebar, desktop: pill items, the active one filled like the site's primary buttons */}
        <nav aria-label="Admin sections" className="sticky top-16 hidden h-[calc(100vh-4rem)] w-60 shrink-0 flex-col gap-1 overflow-y-auto border-r border-border px-3 py-5 md:flex">
          {navItems.map(({ value, label, icon: Icon, dividerAfter }) => (
            <Fragment key={value}>
              <button
                type="button"
                onClick={() => setActiveTab(value)}
                aria-current={activeTab === value ? 'page' : undefined}
                className={cn(
                  'flex w-full items-center gap-3 rounded-full px-4 py-2.5 text-left text-sm font-medium transition-colors',
                  activeTab === value ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {label}
              </button>
              {dividerAfter && <div className="mx-4 my-2 border-t border-border" />}
            </Fragment>
          ))}
        </nav>

        {/* Mobile: the four sections used most, plus "More" for the rest */}
        <MobileNav items={navItems} active={activeTab} onSelect={setActiveTab} onSignOut={logout} />

        {/* Content */}
        <main className="min-w-0 flex-1 px-4 py-8 pb-32 md:px-10 md:py-10 md:pb-12">
          {/* Keyed by section: each one settles in with a short fade and rise instead of popping in */}
          <div key={activeTab} className="mx-auto max-w-4xl animate-in fade-in-0 slide-in-from-bottom-2 duration-200 ease-out motion-reduce:animate-none">
            {renderContent()}
          </div>
        </main>
      </div>
    </div>
  );
};

export default Admin;
