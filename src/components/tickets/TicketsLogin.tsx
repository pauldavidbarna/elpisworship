import { useState } from 'react';
import { Ticket } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function TicketsLogin({ onLogin }: { onLogin: (name: string, password: string) => Promise<void> }) {
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onLogin(name, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full max-w-sm mx-auto">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground">
        <Ticket className="h-5 w-5" aria-hidden="true" />
      </span>
      <h2 className="mt-6 font-display text-[32px] font-bold leading-tight tracking-tight">Tickets</h2>
      <p className="mt-2 text-muted-foreground">Reservations, guests and check-in at the door.</p>
      <form onSubmit={submit} className="mt-8 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="ta-name">Your name <span className="font-normal text-muted-foreground">(optional)</span></Label>
          <Input id="ta-name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
          <p className="text-xs text-muted-foreground">Shown next to the people you check in, so the team can see who let whom in.</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="ta-pw">Password</Label>
          <Input id="ta-pw" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
        <Button type="submit" size="lg" className="w-full" disabled={busy || !password}>{busy ? 'Signing in…' : 'Sign in'}</Button>
      </form>
    </div>
  );
}
