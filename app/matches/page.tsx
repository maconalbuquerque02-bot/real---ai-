'use client';

import { FormEvent, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

type Message = { senderId: string; body: string; createdAt: string };
type Match = { _id: string; propertyTitle: string; status: string; messages: Message[] };

export default function MatchesPage() {
  const [matches, setMatches] = useState<Match[]>([]);
  const [active, setActive] = useState<Match | null>(null);
  const [text, setText] = useState('');

  const load = async () => {
    const data = await apiFetch<{ matches: Match[] }>('/matches');
    setMatches(data.matches);
    setActive((curr) => curr ? data.matches.find((m) => m._id === curr._id) ?? data.matches[0] : data.matches[0]);
  };

  useEffect(() => {
    load();
  }, []);

  const sendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!active || !text.trim()) return;
    await apiFetch(`/match/${active._id}/message`, { method: 'POST', body: JSON.stringify({ body: text }) });
    setText('');
    await load();
  };

  const markViewed = async () => {
    if (!active) return;
    await apiFetch(`/match/${active._id}/view-confirmed`, { method: 'POST' });
    await load();
  };

  return (
    <div className="grid gap-4 md:grid-cols-[240px_1fr]">
      <aside className="space-y-2 rounded-2xl bg-white p-3 shadow-sm">
        {matches.map((item) => (
          <button key={item._id} onClick={() => setActive(item)} className={`w-full rounded-xl px-3 py-2 text-left ${active?._id === item._id ? 'bg-cyan-50' : 'bg-slate-50'}`}>
            <p className="font-medium">{item.propertyTitle}</p>
            <p className="text-xs text-slate-500">{item.status}</p>
          </button>
        ))}
      </aside>
      <section className="rounded-2xl bg-white p-4 shadow-sm">
        {active ? (
          <>
            <div className="mb-4 space-y-2">
              {active.messages.map((m, i) => (
                <p key={i} className="rounded-lg bg-slate-100 px-3 py-2 text-sm">{m.body}</p>
              ))}
            </div>
            <form onSubmit={sendMessage} className="flex gap-2">
              <input className="flex-1 rounded-xl border px-3 py-2" value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a message" />
              <button className="rounded-xl bg-cyan-500 px-4 py-2 font-semibold text-white">Send</button>
            </form>
            <button onClick={markViewed} className="mt-3 rounded-xl bg-amber-400 px-4 py-2 text-sm font-semibold">Mark property viewed</button>
          </>
        ) : (
          <p>No matches yet.</p>
        )}
      </section>
    </div>
  );
}
