import { useState, useEffect, useRef } from 'react';
import { Image, Video, Calendar, Megaphone, LogOut, Plus, Pencil, Trash2, Lock, X, Upload, Film, Users, LayoutTemplate, Music, BarChart2, Link2, Check, Ticket, ChevronLeft, ChevronRight } from 'lucide-react';
import TicketsAdmin from '@/components/tickets/TicketsAdmin';
import { saveVideo, deleteVideo } from '@/lib/videoDB';
import { uploadPdf, deletePdf } from '@/lib/pdfStorage';
import { uploadPhoto, deletePhoto } from '@/lib/photoStorage';
import { scheduleSave, getAnalyticsEvents, type AnalyticsEvent } from '@/lib/supabase';
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import {
  getResourcesData,
  RESOURCES_UPDATED_EVENT,
  saveResourcesData,
  nextId,
  type ResourcesData,
  type PhotoGallery,
  type Video as VideoType,
  type ResourceEvent,
  type Announcement,
  type TeamMember,
  type Song,
} from '@/lib/resourcesData';

const ADMIN_PASSWORD = 'elpis2024';
const AUTH_KEY = 'elpis_admin_auth';

function extractYoutubeId(input: string): string {
  const m = input.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/);
  if (m) return m[1];
  return input.trim();
}

// ── Photos Admin ───────────────────────────────────────────────────────────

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
      <div className="flex justify-between items-center mb-4">
        <h2 className="font-semibold text-lg">Photo Galleries</h2>
        <Button size="sm" onClick={openAdd}><Plus className="h-4 w-4 mr-1" /> Add gallery</Button>
      </div>
      <div className="space-y-2">
        {data.photos.map((g) => (
          <Card key={g.id} className="border shadow-sm">
            <CardContent className="p-4 flex justify-between items-center">
              <div className="flex items-center gap-3">
                {g.images[0]
                  ? <img src={g.images[0]} className="w-14 h-10 object-cover rounded" />
                  : <div className="w-14 h-10 bg-muted rounded flex items-center justify-center"><Image className="h-5 w-5 text-muted-foreground" /></div>
                }
                <div>
                  <p className="font-medium">{g.title}</p>
                  <p className="text-sm text-muted-foreground">{g.images.length} {g.images.length === 1 ? 'photo' : 'photos'}</p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button size="icon" variant="ghost" onClick={() => openEdit(g)}><Pencil className="h-4 w-4" /></Button>
                <Button size="icon" variant="ghost" className="text-destructive" onClick={() => remove(g.id)}><Trash2 className="h-4 w-4" /></Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={open} onOpenChange={(v) => { if (!v) cancel(); else setOpen(v); }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? 'Edit gallery' : 'New gallery'}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label>Gallery title</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>

            {/* Upload zone */}
            <div
              className="border-2 border-dashed rounded-lg p-6 text-center cursor-pointer hover:border-primary transition-colors"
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
                        'relative group aspect-square rounded cursor-grab active:cursor-grabbing',
                        dragIdx === idx && 'opacity-40',
                        overIdx === idx && dragIdx !== null && dragIdx !== idx && 'ring-2 ring-primary ring-offset-2',
                      )}
                    >
                      <img src={src} alt={`Photo ${idx + 1}`} className="w-full h-full object-cover rounded pointer-events-none" draggable={false} />
                      <span className="absolute top-1 left-1 bg-black/70 text-white text-xs font-semibold rounded px-1.5 py-0.5">
                        {idx === 0 ? 'Cover' : idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeImage(idx)}
                        aria-label={`Remove photo ${idx + 1}`}
                        className="absolute top-1 right-1 bg-black/70 text-white rounded-full p-1 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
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

// ── Videos Admin ───────────────────────────────────────────────────────────

function VideosAdmin({ data, onChange }: { data: ResourcesData; onChange: (d: ResourcesData) => void }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<VideoType | null>(null);
  const [title, setTitle] = useState('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const openAdd = () => { setEditing(null); setTitle(''); setVideoFile(null); setOpen(true); };
  const openEdit = (v: VideoType) => { setEditing(v); setTitle(v.title); setVideoFile(null); setOpen(true); };

  const handleFile = (files: FileList | null) => {
    if (files?.[0]) setVideoFile(files[0]);
  };

  const save = async () => {
    if (!editing && !videoFile) return;
    setUploading(true);
    try {
      if (editing) {
        // rename only - no new file
        if (videoFile) {
          await deleteVideo(editing.dbKey);
          const newKey = `video_${Date.now()}`;
          await saveVideo(newKey, videoFile);
          onChange({ ...data, videos: data.videos.map((v) => v.id === editing.id ? { ...v, title, dbKey: newKey } : v) });
        } else {
          onChange({ ...data, videos: data.videos.map((v) => v.id === editing.id ? { ...v, title } : v) });
        }
      } else if (videoFile) {
        const dbKey = `video_${Date.now()}`;
        await saveVideo(dbKey, videoFile);
        onChange({ ...data, videos: [...data.videos, { id: nextId(data.videos), title, dbKey }] });
      }
      setOpen(false);
    } finally {
      setUploading(false);
    }
  };

  const remove = async (v: VideoType) => {
    await deleteVideo(v.dbKey);
    onChange({ ...data, videos: data.videos.filter((x) => x.id !== v.id) });
  };

  return (
    <>
      <div className="flex justify-between items-center mb-4">
        <h2 className="font-semibold text-lg">Videos</h2>
        <Button size="sm" onClick={openAdd}><Plus className="h-4 w-4 mr-1" /> Add video</Button>
      </div>
      <div className="space-y-2">
        {data.videos.map((v) => (
          <Card key={v.id} className="border shadow-sm">
            <CardContent className="p-4 flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="w-14 h-10 bg-muted rounded flex items-center justify-center">
                  <Film className="h-5 w-5 text-muted-foreground" />
                </div>
                <p className="font-medium">{v.title}</p>
              </div>
              <div className="flex gap-2">
                <Button size="icon" variant="ghost" onClick={() => openEdit(v)}><Pencil className="h-4 w-4" /></Button>
                <Button size="icon" variant="ghost" className="text-destructive" onClick={() => remove(v)}><Trash2 className="h-4 w-4" /></Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{editing ? 'Edit video' : 'New video'}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label>Title</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>{editing ? 'Replace file (optional)' : 'Video file'}</Label>
              <div
                className="border-2 border-dashed rounded-lg p-6 text-center cursor-pointer hover:border-primary transition-colors"
                onClick={() => fileRef.current?.click()}
              >
                <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  {videoFile ? videoFile.name : 'Click to select a video file'}
                </p>
                <p className="text-xs text-muted-foreground mt-1">MP4, MOV, WebM</p>
                <input
                  ref={fileRef}
                  type="file"
                  accept="video/*"
                  className="hidden"
                  onChange={(e) => handleFile(e.target.files)}
                />
              </div>
              {videoFile && (
                <video src={URL.createObjectURL(videoFile)} controls className="w-full rounded mt-2 max-h-48" />
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={uploading || (!editing && !videoFile)}>
              {uploading ? 'Saving...' : 'Save'}
            </Button>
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

  const EventRow = ({ e }: { e: ResourceEvent }) => (
    <Card className="border shadow-sm">
      <CardContent className="p-4 flex justify-between items-center">
        <div>
          <p className="font-medium">{e.title}</p>
          <p className="text-sm text-muted-foreground">{e.location} · {e.date}</p>
        </div>
        <div className="flex gap-2">
          <Button size="icon" variant="ghost" onClick={() => openEdit(e)}><Pencil className="h-4 w-4" /></Button>
          <Button size="icon" variant="ghost" className="text-destructive" onClick={() => remove(e.id)}><Trash2 className="h-4 w-4" /></Button>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <>
      <div className="flex justify-between items-center mb-4">
        <h2 className="font-semibold text-lg">Events</h2>
        <Button size="sm" onClick={openAdd}><Plus className="h-4 w-4 mr-1" /> Add</Button>
      </div>
      <div className="space-y-6">
        <div>
          <p className="text-sm font-medium text-muted-foreground mb-2">Upcoming</p>
          <div className="space-y-2">{upcoming.map((e) => <EventRow key={e.id} e={e} />)}</div>
        </div>
        <div>
          <p className="text-sm font-medium text-muted-foreground mb-2">Past</p>
          <div className="space-y-2 opacity-75">{past.map((e) => <EventRow key={e.id} e={e} />)}</div>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? 'Edit event' : 'New event'}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label>Title</Label>
              <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label>Date</Label>
              <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <div className="space-y-1">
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
            <div className="space-y-1">
              <Label>Location name</Label>
              <Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="e.g. Εκκλησία Καλλιθέας" />
            </div>
            <div className="space-y-1">
              <Label>Google Maps URL <span className="text-muted-foreground text-xs">(optional)</span></Label>
              <Input value={form.locationUrl} onChange={(e) => setForm({ ...form, locationUrl: e.target.value })} placeholder="https://maps.google.com/..." />
            </div>
            <div className="space-y-1">
              <Label>Eventbrite / Ticket URL <span className="text-muted-foreground text-xs">(optional)</span></Label>
              <Input value={form.ticketUrl} onChange={(e) => setForm({ ...form, ticketUrl: e.target.value })} placeholder="https://www.eventbrite.com/e/..." />
            </div>
            <div className="space-y-1">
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
      <div className="flex justify-between items-center mb-4">
        <h2 className="font-semibold text-lg">Announcements</h2>
        <Button size="sm" onClick={openAdd}><Plus className="h-4 w-4 mr-1" /> Add</Button>
      </div>
      <div className="space-y-2">
        {data.announcements.map((a) => (
          <Card key={a.id} className="border shadow-sm">
            <CardContent className="p-4">
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-3 flex-1 mr-4">
                  {a.image
                    ? <img src={a.image} className="w-14 h-10 object-cover rounded shrink-0" />
                    : <div className="w-14 h-10 bg-muted rounded shrink-0" />
                  }
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <p className="font-medium">{a.title}</p>
                      <Badge variant="outline" className="text-xs">{a.date}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{a.content}</p>
                  </div>
                </div>
                <div className="flex gap-2 shrink-0">
                  <Button size="icon" variant="ghost" title="Copy ad link" onClick={() => copyLink(a)}>
                    {copiedId === a.id ? <Check className="h-4 w-4 text-green-600" /> : <Link2 className="h-4 w-4" />}
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => openEdit(a)}><Pencil className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" className="text-destructive" onClick={() => remove(a.id)}><Trash2 className="h-4 w-4" /></Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? 'Edit announcement' : 'New announcement'}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label>Title</Label>
              <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label>Date</Label>
              <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label>Content</Label>
              <Textarea rows={4} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label>Link <span className="text-muted-foreground font-normal">(optional)</span></Label>
              <Input value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} placeholder="https://..." />
            </div>
            <div className="space-y-1">
              <Label>Image (optional)</Label>
              <div
                className="border-2 border-dashed rounded-lg p-4 text-center cursor-pointer hover:border-primary transition-colors"
                onClick={() => fileRef.current?.click()}
              >
                {form.image
                  ? <img src={form.image} className="max-h-40 mx-auto rounded object-cover" />
                  : (
                    <>
                      <Upload className="h-6 w-6 mx-auto mb-1 text-muted-foreground" />
                      <p className="text-sm text-muted-foreground">{uploading ? 'Processing...' : 'Click to add an image'}</p>
                    </>
                  )
                }
              </div>
              {form.image && (
                <button type="button" className="text-xs text-destructive underline mt-1" onClick={() => setForm((f) => ({ ...f, image: '' }))}>
                  Remove image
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
      <div className="flex justify-between items-center mb-4">
        <h2 className="font-semibold text-lg">Meet the Team</h2>
        <Button size="sm" onClick={openAdd}><Plus className="h-4 w-4 mr-1" /> Add member</Button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {data.team.map((m) => (
          <Card key={m.id} className="border shadow-sm">
            <CardContent className="p-3 flex items-center gap-3">
              {m.image
                ? <img src={m.image} className="w-12 h-12 object-cover rounded-full shrink-0" />
                : <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center shrink-0"><Users className="h-5 w-5 text-muted-foreground" /></div>
              }
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate">{m.name || <span className="text-muted-foreground italic">No name</span>}</p>
                <p className="text-sm text-primary-ink truncate">{m.role}</p>
                {m.description && <p className="text-xs text-muted-foreground truncate">{m.description}</p>}
              </div>
              <div className="flex gap-1 shrink-0">
                <Button size="icon" variant="ghost" onClick={() => openEdit(m)}><Pencil className="h-4 w-4" /></Button>
                <Button size="icon" variant="ghost" className="text-destructive" onClick={() => remove(m.id)}><Trash2 className="h-4 w-4" /></Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editing ? 'Edit member' : 'New member'}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            {/* Photo upload + reposition */}
            <div className="space-y-2">
              <Label>Profile photo</Label>
              <div className="flex items-center gap-4">
                <div className="relative shrink-0">
                  <div
                    className={`w-24 h-24 rounded-full overflow-hidden bg-muted flex items-center justify-center border-2 border-dashed ${form.image ? 'cursor-grab active:cursor-grabbing border-primary/40' : 'cursor-pointer hover:border-primary'} transition-colors select-none`}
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
                <div className="text-sm text-muted-foreground space-y-1">
                  <button
                    type="button"
                    className="block text-xs underline hover:text-foreground transition-colors"
                    onClick={() => fileRef.current?.click()}
                  >
                    {form.image ? 'Change photo' : 'Upload photo'}
                  </button>
                  {form.image && <p className="text-xs">Drag the photo to adjust position</p>}
                  {uploading && <p className="text-primary-ink text-xs">Processing...</p>}
                </div>
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleFile(e.target.files)} />
              </div>
            </div>

            <div className="space-y-1">
              <Label>Nume</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="ex: Andrei Pop" />
            </div>
            <div className="space-y-1">
              <Label>Instrument / Role</Label>
              <Input value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} placeholder="e.g. Guitar & Vocals" />
            </div>
            <div className="space-y-1">
              <Label>Descriere</Label>
              <Textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="A few words about this member..." />
            </div>
            <div className="space-y-1">
              <Label>Instagram</Label>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">@</span>
                <Input value={form.instagram} onChange={(e) => setForm({ ...form, instagram: e.target.value })} placeholder="username" />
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
    { value: 'hero',          label: 'Hero',          icon: LayoutTemplate, desc: 'Manage carousel images on the homepage' },
    { value: 'team',          label: 'Team',          icon: Users,          desc: 'Add or edit band members' },
    { value: 'photos',        label: 'Photos',        icon: Image,          desc: 'Upload photos and manage galleries' },
    { value: 'videos',        label: 'Videos',        icon: Video,          desc: 'Add worship session recordings' },
    { value: 'events',        label: 'Events',        icon: Calendar,       desc: 'Upcoming and past events' },
    { value: 'announcements', label: 'Announcements', icon: Megaphone,      desc: 'Post news and updates' },
    { value: 'songs',         label: 'Lyrics',        icon: Music,          desc: 'Manage song lyrics and chords PDFs' },
  ];

  const upcomingCount = data.events.filter((e) => e.type === 'upcoming').length;
  const photosCount = data.photos.reduce((acc, g) => acc + g.images.length, 0);
  const songsCount = (data.songs ?? []).length;
  const heroCount = data.heroImages.length;

  return (
    <div className="max-w-3xl mx-auto">
      {/* Welcome */}
      <div className="mb-8 p-6 rounded-2xl bg-primary/5 border border-primary/10">
        <div className="flex items-center gap-4 mb-3">
          <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center shrink-0">
            <Lock className="h-6 w-6 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Welcome to Elpis Worship Admin</h1>
            <p className="text-sm text-muted-foreground">Manage all your website content from here.</p>
          </div>
        </div>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Use the sidebar on the left to navigate between sections. All changes are saved automatically and synced to the live website.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
        {[
          { label: 'Hero images',      value: heroCount },
          { label: 'Photos uploaded',  value: photosCount },
          { label: 'Songs',            value: songsCount },
          { label: 'Upcoming events',  value: upcomingCount },
        ].map(({ label, value }) => (
          <div key={label} className="rounded-xl border bg-background p-4 text-center">
            <p className="text-2xl font-bold text-primary-ink">{value}</p>
            <p className="text-xs text-muted-foreground mt-1">{label}</p>
          </div>
        ))}
      </div>

      {/* Quick access */}
      <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Quick access</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {shortcuts.map(({ value, label, icon: Icon, desc }) => (
          <button
            key={value}
            onClick={() => onNavigate(value)}
            className="flex items-start gap-3 p-4 rounded-xl border bg-background hover:border-primary hover:bg-primary/5 transition text-left group"
          >
            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
              <Icon className="h-4 w-4 text-primary-ink group-hover:text-primary-foreground" />
            </div>
            <div>
              <p className="font-medium text-sm">{label}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{desc}</p>
            </div>
          </button>
        ))}
      </div>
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
      <div className="flex justify-between items-center mb-4">
        <h2 className="font-semibold text-lg">Hero Images (Carousel)</h2>
        <Button size="sm" onClick={() => fileRef.current?.click()} disabled={uploading}>
          <Plus className="h-4 w-4 mr-1" /> {uploading ? 'Processing...' : 'Add photos'}
        </Button>
        <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => handleFiles(e.target.files)} />
      </div>

      {/* Hero Preview */}
      {previewImage && (
        <div className="mb-6">
          <p className="text-sm font-medium mb-2 text-muted-foreground">Preview — Image {(previewIdx ?? 0) + 1}</p>
          <div className="relative w-full rounded-xl overflow-hidden" style={{ aspectRatio: '16/7' }}>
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
          className="border-2 border-dashed rounded-lg p-12 text-center cursor-pointer hover:border-primary transition-colors"
          onClick={() => fileRef.current?.click()}
        >
          <Upload className="h-10 w-10 mx-auto mb-3 text-muted-foreground" />
          <p className="text-muted-foreground">Click to add the first hero image</p>
          <p className="text-xs text-muted-foreground mt-1">Will be displayed as a slideshow on the home page</p>
        </div>
      )}

      <div className="space-y-3">
        {data.heroImages.map((img, idx) => (
          <Card
            key={idx}
            className={`border shadow-sm cursor-pointer transition ${!img.enabled ? 'opacity-40' : ''} ${previewIdx === idx ? 'ring-2 ring-primary' : 'hover:border-primary/50'}`}
            onClick={() => setPreviewIdx(previewIdx === idx ? null : idx)}
          >
            <CardContent className="p-3 flex items-center gap-3">
              <img src={img.src} className="w-24 h-14 object-cover rounded shrink-0" style={{ objectPosition: `50% ${img.posY}%` }} />
              <div className="flex-1 text-sm text-muted-foreground">
                Image {idx + 1}
                {!img.enabled && <span className="ml-2 text-xs text-muted-foreground">(hidden)</span>}
                {previewIdx === idx && <span className="ml-2 text-primary-ink text-xs font-medium">● editing</span>}
              </div>
              <div className="flex gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                <Button
                  size="sm"
                  variant={img.enabled ? 'outline' : 'secondary'}
                  className="text-xs h-8 px-2"
                  onClick={() => toggleEnabled(idx)}
                >
                  {img.enabled ? 'Hide' : 'Show'}
                </Button>
                <Button size="icon" variant="ghost" onClick={() => moveUp(idx)} disabled={idx === 0}>↑</Button>
                <Button size="icon" variant="ghost" onClick={() => moveDown(idx)} disabled={idx === data.heroImages.length - 1}>↓</Button>
                <Button size="icon" variant="ghost" className="text-destructive" onClick={() => remove(idx)}><Trash2 className="h-4 w-4" /></Button>
              </div>
            </CardContent>
          </Card>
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
    if (!window.confirm(`Ștergi "${s.title}"?`)) return;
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
      <div className="flex justify-between items-center mb-4">
        <h2 className="font-semibold text-lg">Songs & PDFs</h2>
        <Button size="sm" onClick={openAdd}><Plus className="h-4 w-4 mr-1" /> Add song</Button>
      </div>

      {songs.length === 0 && (
        <div className="border-2 border-dashed rounded-lg p-12 text-center text-muted-foreground">
          <Music className="h-10 w-10 mx-auto mb-3 opacity-30" />
          <p>No songs added yet</p>
        </div>
      )}

      <div className="space-y-3">
        {songs.map((s) => (
          <Card key={s.id} className="border shadow-sm">
            <CardContent className="p-4 flex items-center gap-3">
              <Music className="h-5 w-5 text-primary-ink shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate">{s.title}</p>
                <div className="flex gap-2 mt-1">
                  <span className={`text-xs px-2 py-0.5 rounded-full border ${s.lyricsPdfKey ? 'border-primary text-primary-ink' : 'border-muted-foreground/30 text-muted-foreground'}`}>
                    Lyrics {s.lyricsPdfKey ? '✓' : '—'}
                  </span>
                  <span className={`text-xs px-2 py-0.5 rounded-full border ${s.chordsPdfKey ? 'border-primary text-primary-ink' : 'border-muted-foreground/30 text-muted-foreground'}`}>
                    Chords {s.chordsPdfKey ? '✓' : '—'}
                  </span>
                </div>
              </div>
              <div className="flex gap-1 shrink-0">
                <Button size="icon" variant="ghost" onClick={() => openEdit(s)}><Pencil className="h-4 w-4" /></Button>
                <Button size="icon" variant="ghost" className="text-destructive" onClick={() => remove(s)}><Trash2 className="h-4 w-4" /></Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit song' : 'Add song'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-5 py-2">
            <div className="space-y-1">
              <Label>Greek title</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Εκπληκτική Χάρη" />
            </div>
            <div className="space-y-1">
              <Label>English title <span className="text-muted-foreground font-normal">(optional)</span></Label>
              <Input value={titleEn} onChange={(e) => setTitleEn(e.target.value)} placeholder="ex: Amazing Grace" />
            </div>

            {/* Lyrics PDF */}
            <div className="space-y-2">
              <Label>PDF Lyrics</Label>
              <div className="flex items-center gap-3">
                <div className={`flex-1 text-sm px-3 py-2 rounded border ${lyricsPdfKey ? 'border-primary/50 text-primary-ink bg-primary/5' : 'border-dashed text-muted-foreground'}`}>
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
                <div className={`flex-1 text-sm px-3 py-2 rounded border ${chordsPdfKey ? 'border-primary/50 text-primary-ink bg-primary/5' : 'border-dashed text-muted-foreground'}`}>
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
              <p className="text-xs text-destructive bg-destructive/10 rounded p-2 font-mono break-all">{uploadError}</p>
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

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h2 className="font-semibold text-lg mb-1">Analytics</h2>
        <p className="text-sm text-muted-foreground">Last {events.length} events recorded on the site</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {[
          { label: 'Total events',    value: events.length },
          { label: 'Videos played',   value: byType['video_play']   ?? 0 },
          { label: 'PDFs downloaded', value: byType['pdf_download'] ?? 0 },
          { label: 'Songs viewed',    value: byType['song_view']    ?? 0 },
          { label: 'Songs played',    value: byType['song_play']    ?? 0 },
          { label: 'Photos viewed',   value: byType['photo_view']   ?? 0 },
        ].map(({ label, value }) => (
          <div key={label} className="rounded-xl border bg-background p-4 text-center">
            <p className="text-2xl font-bold text-primary-ink">{value}</p>
            <p className="text-xs text-muted-foreground mt-1">{label}</p>
          </div>
        ))}
      </div>

      {/* Events by type */}
      <Card>
        <CardHeader><CardTitle className="text-base">Events by type</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {Object.entries(byType).sort((a, b) => b[1] - a[1]).map(([name, count]) => (
            <div key={name} className="flex items-center gap-3">
              <span className="text-sm w-44 truncate shrink-0 text-muted-foreground">{EVENT_LABELS[name] ?? name}</span>
              <div className="flex-1 bg-muted rounded-full h-2">
                <div className="bg-primary rounded-full h-2 transition" style={{ width: `${(count / maxCount) * 100}%` }} />
              </div>
              <span className="text-sm font-bold w-8 text-right shrink-0">{count}</span>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Top songs */}
        {topSongs.length > 0 && (
          <Card>
            <CardHeader><CardTitle className="text-base">Top songs</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {topSongs.map(([title, count]) => (
                <div key={title} className="flex items-center justify-between gap-2 text-sm">
                  <span className="truncate text-muted-foreground">{title}</span>
                  <Badge variant="outline" className="shrink-0">{count}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Top videos */}
        {topVideos.length > 0 && (
          <Card>
            <CardHeader><CardTitle className="text-base">Top videos</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {topVideos.map(([title, count]) => (
                <div key={title} className="flex items-center justify-between gap-2 text-sm">
                  <span className="truncate text-muted-foreground">{title}</span>
                  <Badge variant="outline" className="shrink-0">{count}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Recent activity */}
      <Card>
        <CardHeader><CardTitle className="text-base">Recent activity</CardTitle></CardHeader>
        <CardContent>
          <div className="space-y-0">
            {events.slice(0, 30).map((e) => {
              const detail =
                (e.params?.song_title as string) ||
                (e.params?.video_title as string) ||
                (e.params?.gallery_title as string) ||
                (e.params?.tab_name as string) || '';
              return (
                <div key={e.id} className="flex items-center justify-between gap-3 py-2 border-b last:border-0 text-sm">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-medium shrink-0">{EVENT_LABELS[e.event_name] ?? e.event_name}</span>
                    {detail && <span className="text-muted-foreground truncate">— {detail}</span>}
                  </div>
                  <span className="text-xs text-muted-foreground shrink-0">
                    {new Date(e.created_at).toLocaleString('el-GR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ── Main Admin ─────────────────────────────────────────────────────────────

const Admin = () => {
  const [authed, setAuthed] = useState(() => sessionStorage.getItem(AUTH_KEY) === '1');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [data, setData] = useState<ResourcesData>(getResourcesData);
  const [activeTab, setActiveTab] = useState('dashboard');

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

  const login = () => {
    if (password === ADMIN_PASSWORD) {
      sessionStorage.setItem(AUTH_KEY, '1');
      setAuthed(true);
      setError('');
    } else {
      setError('Incorrect password');
    }
  };

  const logout = () => {
    sessionStorage.removeItem(AUTH_KEY);
    setAuthed(false);
    setPassword('');
  };

  if (!authed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted/30">
        <Card className="w-full max-w-sm shadow-xl">
          <CardHeader className="text-center">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-2">
              <Lock className="h-6 w-6 text-primary-ink" />
            </div>
            <CardTitle>Admin Elpis Worship</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1">
              <Label>Password</Label>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && login()}
                placeholder="••••••••"
              />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button className="w-full" onClick={login}>Sign in</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const navItems = [
    { value: 'dashboard',     label: 'Dashboard',     icon: Lock,           dividerAfter: true },
    { value: 'analytics',     label: 'Analytics',     icon: BarChart2,      dividerAfter: true },
    { value: 'hero',          label: 'Hero',          icon: LayoutTemplate },
    { value: 'team',          label: 'Team',          icon: Users },
    { value: 'photos',        label: 'Photos',        icon: Image },
    { value: 'videos',        label: 'Videos',        icon: Video },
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
      case 'videos':        return <VideosAdmin data={data} onChange={setData} />;
      case 'events':        return <EventsAdmin data={data} onChange={setData} />;
      case 'tickets':       return <TicketsAdmin />;
      case 'announcements': return <AnnouncementsAdmin data={data} onChange={setData} />;
      case 'songs':         return <SongsAdmin data={data} onChange={setData} />;
      default:              return null;
    }
  };

  return (
    <div className="min-h-screen bg-muted/20 flex flex-col">
      {/* Top header */}
      <header className="bg-background border-b px-6 py-4 flex justify-between items-center shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
            <Lock className="h-4 w-4 text-primary-foreground" />
          </div>
          <div>
            <p className="font-bold text-sm leading-none">Elpis Worship</p>
            <p className="text-xs text-muted-foreground mt-0.5">Admin Panel</p>
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={logout} className="text-muted-foreground hover:text-foreground">
          <LogOut className="h-4 w-4 mr-2" /> Sign out
        </Button>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar — desktop only */}
        <aside className="hidden md:flex flex-col w-56 bg-background border-r shrink-0 py-4 px-3 gap-1">
          {navItems.map(({ value, label, icon: Icon, dividerAfter }) => (
            <>
              <button
                key={value}
                onClick={() => setActiveTab(value)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left w-full ${
                  activeTab === value
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {label}
              </button>
              {dividerAfter && <div key={`${value}-divider`} className="my-1 border-t" />}
            </>
          ))}
        </aside>

        {/* Mobile top nav */}
        <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-background border-t flex overflow-x-auto">
          {navItems.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              onClick={() => setActiveTab(value)}
              className={`flex flex-col items-center gap-1 px-4 py-3 text-xs font-medium transition-colors shrink-0 ${
                activeTab === value
                  ? 'text-primary-ink border-t-2 border-primary -mt-px'
                  : 'text-muted-foreground'
              }`}
            >
              <Icon className="h-5 w-5" />
              {label}
            </button>
          ))}
        </div>

        {/* Content */}
        <main className="flex-1 overflow-y-auto p-6 pb-24 md:pb-6">
          <div className="max-w-4xl mx-auto">
            {renderContent()}
          </div>
        </main>
      </div>
    </div>
  );
};

export default Admin;
