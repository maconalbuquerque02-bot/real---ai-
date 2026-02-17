const http = require('http');
const { URL } = require('url');
const crypto = require('crypto');

const PORT = Number(process.env.PORT || 3000);

const db = {
  users: [],
  buyerProfiles: [],
  properties: [],
  swipes: [],
  interests: [],
  matches: [],
  behaviourEvents: [],
  sellerSettings: []
};

const sessions = new Map();

const rank = { weak: 1, good: 2, strong: 3 };

function id() {
  return crypto.randomBytes(8).toString('hex');
}

function nowIso() {
  return new Date().toISOString();
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => (data += chunk));
    req.on('end', () => {
      if (!data) return resolve({});
      try {
        resolve(JSON.parse(data));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function json(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(payload));
}

function getAuthUser(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7);
  return sessions.get(token) || null;
}

function computeQualificationScore(profile) {
  const incomeScoreMap = { '<50k': 20, '50k-80k': 40, '80k-150k': 65, '>150k': 85 };
  const timelineScoreMap = { '0-3 months': 85, '3-6 months': 65, '6-12+ months': 45 };
  const income = incomeScoreMap[profile.incomeRange] ?? 35;
  const timeline = timelineScoreMap[profile.timeline] ?? 50;
  const financing = profile.financingType === 'cash' ? 85 : profile.financingType === 'preApproved' ? 75 : 60;
  const budget = profile.budgetMax >= 1_000_000 ? 90 : profile.budgetMax >= 500_000 ? 70 : 55;
  return Math.round((income * 0.35 + timeline * 0.25 + financing * 0.25 + budget * 0.15) * 10) / 10;
}

function computeBehaviourScore(buyerId) {
  const events = db.behaviourEvents.filter((e) => e.buyerId === buyerId);
  if (!events.length) return 50;
  let score = 50;
  const firstReply = events.find((e) => e.type === 'first_reply');
  if (firstReply?.metadata?.hoursToReply != null) {
    const hrs = Number(firstReply.metadata.hoursToReply);
    score += hrs <= 3 ? 20 : hrs <= 24 ? 10 : hrs <= 72 ? 0 : -12;
  }
  const messages = events.filter((e) => e.type === 'message').length;
  const views = events.filter((e) => e.type === 'view_confirmed').length;
  const dropoffs = events.filter((e) => e.type === 'dropoff').length;
  score += Math.min(messages * 3, 18);
  score += views * 10;
  score -= dropoffs * 15;
  return Math.max(0, Math.min(100, score));
}

function deriveStrengthLabel(qualificationScore, behaviourScore) {
  const combined = qualificationScore * 0.6 + behaviourScore * 0.4;
  if (combined >= 75) return 'strong';
  if (combined >= 50) return 'good';
  return 'weak';
}

function refreshBuyerStrength(buyerId) {
  const profile = db.buyerProfiles.find((p) => p.userId === buyerId);
  if (!profile) return;
  profile.behaviourScore = computeBehaviourScore(buyerId);
  profile.strengthLabel = deriveStrengthLabel(profile.qualificationScore, profile.behaviourScore);
}

function getOrCreateSellerSettings(sellerId) {
  let settings = db.sellerSettings.find((s) => s.sellerId === sellerId);
  if (!settings) {
    settings = {
      id: id(),
      sellerId,
      minStrengthLabel: 'good',
      autoAcceptStrong: true,
      autoRejectWeak: false,
      createdAt: nowIso(),
      updatedAt: nowIso()
    };
    db.sellerSettings.push(settings);
  }
  return settings;
}

function applyAutomaticDecision(interest) {
  const property = db.properties.find((p) => p.id === interest.propertyId);
  if (!property) return;
  const profile = db.buyerProfiles.find((p) => p.userId === interest.buyerId);
  const settings = getOrCreateSellerSettings(property.sellerId);
  if (!profile) return;

  if (profile.strengthLabel === 'strong' && settings.autoAcceptStrong) {
    interest.status = 'accepted';
    let match = db.matches.find((m) => m.buyerId === interest.buyerId && m.propertyId === interest.propertyId);
    if (!match) {
      match = {
        id: id(),
        buyerId: interest.buyerId,
        sellerId: property.sellerId,
        propertyId: interest.propertyId,
        status: 'open',
        messages: [],
        createdAt: nowIso(),
        updatedAt: nowIso()
      };
      db.matches.push(match);
    }
  } else if (profile.strengthLabel === 'weak' && settings.autoRejectWeak) {
    interest.status = 'rejected';
  }
}

function seededData() {
  if (db.properties.length > 0) return;
  const sellerId = id();
  db.users.push({ id: sellerId, name: 'Demo Seller', email: 'seller@demo.com', password: 'demo123', role: 'seller', createdAt: nowIso(), updatedAt: nowIso() });
  getOrCreateSellerSettings(sellerId);
  db.properties.push(
    {
      id: id(), sellerId, title: 'Modern Loft Downtown', description: 'Bright loft close to transit and coworking hubs.', price: 480000,
      financingAccepted: ['cash', 'mortgage', 'preApproved'], intentSupported: ['living', 'relocation'], amenities: ['Gym', 'Balcony', 'Parking'],
      location: 'Downtown', images: ['https://images.unsplash.com/photo-1494526585095-c41746248156?w=1200'], createdAt: nowIso(), updatedAt: nowIso()
    },
    {
      id: id(), sellerId, title: 'Family Home with Garden', description: 'Quiet neighborhood, great schools and private garden.', price: 620000,
      financingAccepted: ['mortgage', 'preApproved'], intentSupported: ['living', 'investment'], amenities: ['Garden', 'Parking', 'Pet Friendly'],
      location: 'North Hills', images: ['https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=1200'], createdAt: nowIso(), updatedAt: nowIso()
    }
  );
}

seededData();

function indexHtml() {
  return `<!doctype html>
<html>
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Real.ai (Zero-Install)</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script crossorigin src="https://unpkg.com/react@18/umd/react.development.js"></script>
  <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"></script>
  <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
</head>
<body class="bg-slate-50 text-slate-900">
  <div id="root"></div>
  <script type="text/babel">
    const { useEffect, useMemo, useState } = React;

    const API = '/api';
    const AMENITIES = ['Parking', 'Gym', 'Pool', 'Balcony', 'Garden', 'Pet Friendly'];

    const auth = {
      get: () => JSON.parse(localStorage.getItem('real_ai_auth') || 'null'),
      set: (v) => localStorage.setItem('real_ai_auth', JSON.stringify(v)),
      clear: () => localStorage.removeItem('real_ai_auth')
    };

    async function api(path, opts = {}) {
      const session = auth.get();
      const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
      if (session?.token) headers.Authorization = 'Bearer ' + session.token;
      const res = await fetch(API + path, { ...opts, headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Request failed');
      return data;
    }

    function Badge({ label }) {
      const map = { strong: '🔥 Strong', good: '👍 Good', weak: '⚠️ Weak' };
      const cls = { strong: 'bg-emerald-100 text-emerald-700', good: 'bg-cyan-100 text-cyan-700', weak: 'bg-amber-100 text-amber-700' };
      return <span className={'px-2 py-1 rounded-full text-xs font-semibold ' + cls[label]}>{map[label]}</span>
    }

    function App() {
      const [session, setSession] = useState(auth.get());
      const [page, setPage] = useState('home');
      const [error, setError] = useState('');

      useEffect(() => {
        if (!session) return setPage('home');
        setPage(session.user.role === 'buyer' ? 'onboarding' : 'seller-properties');
      }, [session]);

      const logout = () => { auth.clear(); setSession(null); setError(''); setPage('home'); };

      return (
        <div className="max-w-5xl mx-auto p-4 md:p-8 space-y-6">
          <header className="bg-white rounded-2xl shadow-sm p-4 flex items-center justify-between">
            <h1 className="text-xl font-bold text-fuchsia-600">Real.ai</h1>
            <div className="flex gap-2">
              {session ? <button className="px-3 py-1 rounded bg-slate-200" onClick={logout}>Logout</button> : null}
            </div>
          </header>

          {error ? <div className="p-3 rounded-xl bg-red-50 text-red-700 text-sm">{error}</div> : null}

          {page === 'home' && <Home setPage={setPage} />}
          {page === 'register' && <Register setSession={setSession} setError={setError} />}
          {page === 'login' && <Login setSession={setSession} setError={setError} />}
          {page === 'onboarding' && <BuyerOnboarding onDone={() => setPage('swipe')} setError={setError} />}
          {page === 'swipe' && <BuyerSwipe setPage={setPage} setError={setError} />}
          {page === 'seller-properties' && <SellerProperties setPage={setPage} setError={setError} />}
          {page === 'seller-interests' && <SellerInterests setPage={setPage} setError={setError} />}
          {page === 'seller-settings' && <SellerSettings setPage={setPage} setError={setError} />}
          {page === 'matches' && <Matches setPage={setPage} setError={setError} />}
        </div>
      );
    }

    function Nav({ setPage, role }) {
      return <div className="flex flex-wrap gap-2">{role === 'buyer' ? (
        <>
          <button className="px-3 py-2 bg-cyan-500 text-white rounded-xl" onClick={() => setPage('onboarding')}>Onboarding</button>
          <button className="px-3 py-2 bg-fuchsia-500 text-white rounded-xl" onClick={() => setPage('swipe')}>Swipe</button>
        </>
      ) : (
        <>
          <button className="px-3 py-2 bg-amber-400 rounded-xl" onClick={() => setPage('seller-properties')}>Properties</button>
          <button className="px-3 py-2 bg-cyan-500 text-white rounded-xl" onClick={() => setPage('seller-interests')}>Interests</button>
          <button className="px-3 py-2 bg-fuchsia-500 text-white rounded-xl" onClick={() => setPage('seller-settings')}>Settings</button>
        </>
      )}<button className="px-3 py-2 bg-slate-200 rounded-xl" onClick={() => setPage('matches')}>Matches</button></div>
    }

    function Home({ setPage }) {
      return <div className="text-center space-y-6 bg-white rounded-2xl p-8 shadow-sm">
        <h2 className="text-3xl font-bold">Swipe homes. Match smarter.</h2>
        <p className="text-slate-600">Buyers move fast. Sellers get a clean strength signal: Strong, Good, Weak.</p>
        <div className="grid sm:grid-cols-2 gap-4 max-w-xl mx-auto">
          <button onClick={() => setPage('register')} className="py-4 rounded-2xl text-white font-semibold bg-cyan-500">I’m a Buyer</button>
          <button onClick={() => setPage('register')} className="py-4 rounded-2xl text-white font-semibold bg-fuchsia-500">I’m a Seller</button>
        </div>
        <button className="text-sm text-slate-500 underline" onClick={() => setPage('login')}>Already have an account? Login</button>
      </div>
    }

    function Register({ setSession, setError }) {
      const [name, setName] = useState('');
      const [email, setEmail] = useState('');
      const [password, setPassword] = useState('');
      const [role, setRole] = useState('buyer');
      const submit = async (e) => {
        e.preventDefault();
        try {
          const data = await api('/auth/register', { method: 'POST', body: JSON.stringify({ name, email, password, role }) });
          auth.set(data); setSession(data); setError('');
        } catch (e) { setError(e.message); }
      };
      return <form onSubmit={submit} className="bg-white rounded-2xl p-6 shadow-sm max-w-md mx-auto space-y-3">
        <h3 className="text-xl font-semibold">Create account</h3>
        <input className="w-full border rounded-xl px-3 py-2" placeholder="Name" value={name} onChange={e => setName(e.target.value)} required />
        <input className="w-full border rounded-xl px-3 py-2" type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required />
        <input className="w-full border rounded-xl px-3 py-2" type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} required />
        <select className="w-full border rounded-xl px-3 py-2" value={role} onChange={e => setRole(e.target.value)}>
          <option value="buyer">Buyer</option><option value="seller">Seller</option>
        </select>
        <button className="w-full py-2 rounded-xl bg-cyan-500 text-white font-semibold">Register</button>
      </form>;
    }

    function Login({ setSession, setError }) {
      const [email, setEmail] = useState('');
      const [password, setPassword] = useState('');
      const submit = async (e) => {
        e.preventDefault();
        try { const data = await api('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }); auth.set(data); setSession(data); setError(''); }
        catch (e) { setError(e.message); }
      };
      return <form onSubmit={submit} className="bg-white rounded-2xl p-6 shadow-sm max-w-md mx-auto space-y-3">
        <h3 className="text-xl font-semibold">Login</h3>
        <input className="w-full border rounded-xl px-3 py-2" type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required />
        <input className="w-full border rounded-xl px-3 py-2" type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} required />
        <button className="w-full py-2 rounded-xl bg-fuchsia-500 text-white font-semibold">Login</button>
      </form>;
    }

    function BuyerOnboarding({ onDone, setError }) {
      const role = auth.get()?.user?.role;
      const [form, setForm] = useState({ budgetMin: 200000, budgetMax: 650000, financingType: 'mortgage', intent: 'living', timeline: '0-3 months', requiredAmenities: [], incomeRange: '80k-150k' });
      const toggleAmenity = (a) => setForm((f) => ({ ...f, requiredAmenities: f.requiredAmenities.includes(a) ? f.requiredAmenities.filter(x => x !== a) : [...f.requiredAmenities, a] }));
      const submit = async (e) => { e.preventDefault(); try { await api('/buyer/profile', { method: 'POST', body: JSON.stringify(form) }); setError(''); onDone(); } catch (e) { setError(e.message); } };
      return <div className="space-y-4"><Nav setPage={(p)=>window.__setPage(p)} role={role} /><form onSubmit={submit} className="bg-white rounded-2xl p-6 shadow-sm space-y-3">
        <h3 className="text-xl font-semibold">Buyer Onboarding</h3>
        <div className="grid md:grid-cols-2 gap-3"><input className="border rounded-xl px-3 py-2" type="number" value={form.budgetMin} onChange={e=>setForm({...form,budgetMin:Number(e.target.value)})} />
        <input className="border rounded-xl px-3 py-2" type="number" value={form.budgetMax} onChange={e=>setForm({...form,budgetMax:Number(e.target.value)})} /></div>
        <div className="grid md:grid-cols-3 gap-3">
          <select className="border rounded-xl px-3 py-2" value={form.financingType} onChange={e=>setForm({...form,financingType:e.target.value})}><option>cash</option><option>mortgage</option><option>preApproved</option></select>
          <select className="border rounded-xl px-3 py-2" value={form.intent} onChange={e=>setForm({...form,intent:e.target.value})}><option>living</option><option>investment</option><option>relocation</option></select>
          <select className="border rounded-xl px-3 py-2" value={form.timeline} onChange={e=>setForm({...form,timeline:e.target.value})}><option>0-3 months</option><option>3-6 months</option><option>6-12+ months</option></select>
        </div>
        <select className="border rounded-xl px-3 py-2 w-full" value={form.incomeRange} onChange={e=>setForm({...form,incomeRange:e.target.value})}><option>{'<50k'}</option><option>50k-80k</option><option>80k-150k</option><option>{'>150k'}</option></select>
        <div className="flex flex-wrap gap-2">{AMENITIES.map(a => <button key={a} type="button" onClick={()=>toggleAmenity(a)} className={'px-3 py-1 rounded-full text-sm ' + (form.requiredAmenities.includes(a)?'bg-fuchsia-500 text-white':'bg-slate-100')}>{a}</button>)}</div>
        <button className="px-4 py-2 rounded-xl bg-cyan-500 text-white font-semibold">Save & Start Swiping</button>
      </form></div>;
    }

    function BuyerSwipe({ setPage, setError }) {
      const [properties, setProperties] = useState([]);
      useEffect(() => { load(); }, []);
      const load = async () => { try { const d = await api('/buyer/feed'); setProperties(d.properties); } catch (e) { setError(e.message); } };
      const swipe = async (direction) => { if (!properties[0]) return; try { await api('/swipe', { method: 'POST', body: JSON.stringify({ propertyId: properties[0].id, direction }) }); setProperties(p => p.slice(1)); } catch (e) { setError(e.message); } };
      const role = auth.get()?.user?.role;
      const p = properties[0];
      return <div className="space-y-4"><Nav setPage={setPage} role={role} />{p ? <div className="bg-white rounded-2xl p-4 shadow-sm max-w-xl mx-auto space-y-3">
        <img src={p.images?.[0]} className="rounded-xl w-full h-64 object-cover" />
        <h3 className="text-xl font-semibold">{p.title}</h3><p>{p.location}</p><p className="text-fuchsia-600 font-bold">\${p.price.toLocaleString()}</p>
        <p className="text-sm text-slate-600">{p.description}</p>
        <div className="flex gap-2"><button onClick={()=>swipe('left')} className="flex-1 py-2 rounded-xl bg-slate-200">Not for me</button><button onClick={()=>swipe('right')} className="flex-1 py-2 rounded-xl bg-fuchsia-500 text-white">Interested</button></div>
      </div> : <div className="bg-white rounded-2xl p-6 text-center shadow-sm">No matching listings left.</div>}</div>;
    }

    function SellerProperties({ setPage, setError }) {
      const role = auth.get()?.user?.role;
      const [items, setItems] = useState([]);
      const [form, setForm] = useState({ title: '', description: '', price: 400000, financingAccepted: ['cash','mortgage'], intentSupported: ['living'], amenities: ['Parking'], location: '', images: ['https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=1200'] });
      useEffect(() => { load(); }, []);
      const load = async () => { try { const d = await api('/properties/mine'); setItems(d.properties); } catch (e) { setError(e.message); } };
      const submit = async (e) => { e.preventDefault(); try { await api('/properties', { method: 'POST', body: JSON.stringify(form) }); setForm({ ...form, title:'', description:'', location:'' }); load(); } catch (e) { setError(e.message); } };
      return <div className="space-y-4"><Nav setPage={setPage} role={role} /><form onSubmit={submit} className="bg-white rounded-2xl p-4 shadow-sm space-y-2">
        <h3 className="font-semibold">Add Property</h3>
        <input className="w-full border rounded-xl px-3 py-2" placeholder="Title" value={form.title} onChange={e=>setForm({...form,title:e.target.value})} required />
        <textarea className="w-full border rounded-xl px-3 py-2" placeholder="Description" value={form.description} onChange={e=>setForm({...form,description:e.target.value})} required />
        <div className="grid md:grid-cols-2 gap-2"><input className="border rounded-xl px-3 py-2" type="number" value={form.price} onChange={e=>setForm({...form,price:Number(e.target.value)})} /><input className="border rounded-xl px-3 py-2" placeholder="Location" value={form.location} onChange={e=>setForm({...form,location:e.target.value})} required /></div>
        <button className="px-4 py-2 bg-cyan-500 text-white rounded-xl">Save</button>
      </form>
      <div className="grid md:grid-cols-2 gap-3">{items.map(p => <div key={p.id} className="bg-white rounded-xl p-3 shadow-sm"><h4 className="font-semibold">{p.title}</h4><p className="text-sm">{p.location}</p><p className="font-bold text-fuchsia-600">\${p.price.toLocaleString()}</p></div>)}</div></div>
    }

    function SellerInterests({ setPage, setError }) {
      const role = auth.get()?.user?.role;
      const [items, setItems] = useState([]);
      const load = async () => { try { const d = await api('/seller/interests'); setItems(d.interests); } catch (e) { setError(e.message); } };
      useEffect(() => { load(); }, []);
      const action = async (interestId, type) => { try { await api('/seller/match/' + interestId + '/' + type, { method: 'POST' }); load(); } catch (e) { setError(e.message); } };
      return <div className="space-y-4"><Nav setPage={setPage} role={role} />{items.map(i => <div key={i.interestId} className="bg-white rounded-xl p-4 shadow-sm space-y-2"><div className="flex justify-between"><div><p className="font-semibold">{i.buyerName}</p><p className="text-xs">{i.propertyTitle}</p></div><Badge label={i.strengthLabel} /></div><p className="text-sm">Intent: {i.intent} · Timeline: {i.timeline}</p><div className="flex gap-2"><button onClick={()=>action(i.interestId,'accept')} className="px-3 py-1 bg-cyan-500 text-white rounded">Accept</button><button onClick={()=>action(i.interestId,'reject')} className="px-3 py-1 bg-slate-200 rounded">Reject</button></div></div>)}</div>
    }

    function SellerSettings({ setPage, setError }) {
      const role = auth.get()?.user?.role;
      const [form, setForm] = useState({ minStrengthLabel:'good', autoAcceptStrong:true, autoRejectWeak:false });
      useEffect(() => { api('/seller/settings').then(d => setForm(d.settings)).catch(e => setError(e.message)); }, []);
      const submit = async (e) => { e.preventDefault(); try { await api('/seller/settings', { method: 'POST', body: JSON.stringify(form) }); setError(''); alert('Saved'); } catch (e) { setError(e.message); } };
      return <div className="space-y-4"><Nav setPage={setPage} role={role} /><form onSubmit={submit} className="bg-white rounded-2xl p-4 shadow-sm max-w-xl space-y-3"><select className="w-full border rounded-xl px-3 py-2" value={form.minStrengthLabel} onChange={e=>setForm({...form,minStrengthLabel:e.target.value})}><option value="weak">Weak and above</option><option value="good">Good and above</option><option value="strong">Strong only</option></select><label className="block"><input type="checkbox" checked={form.autoAcceptStrong} onChange={e=>setForm({...form,autoAcceptStrong:e.target.checked})} /> Auto accept strong</label><label className="block"><input type="checkbox" checked={form.autoRejectWeak} onChange={e=>setForm({...form,autoRejectWeak:e.target.checked})} /> Auto reject weak</label><button className="px-4 py-2 rounded-xl bg-fuchsia-500 text-white">Save</button></form></div>
    }

    function Matches({ setPage, setError }) {
      const role = auth.get()?.user?.role;
      const [matches, setMatches] = useState([]);
      const [activeId, setActiveId] = useState(null);
      const [text, setText] = useState('');
      const load = async () => { try { const d = await api('/matches'); setMatches(d.matches); setActiveId((c) => c || d.matches[0]?.id || null); } catch (e) { setError(e.message); } };
      useEffect(() => { load(); }, []);
      const active = matches.find(m => m.id === activeId);
      const send = async (e) => { e.preventDefault(); if (!active || !text.trim()) return; try { await api('/match/' + active.id + '/message', { method: 'POST', body: JSON.stringify({ body: text }) }); setText(''); load(); } catch (e) { setError(e.message); } };
      const view = async () => { if (!active) return; try { await api('/match/' + active.id + '/view-confirmed', { method: 'POST' }); load(); } catch (e) { setError(e.message); } };
      return <div className="space-y-4"><Nav setPage={setPage} role={role} /><div className="grid md:grid-cols-[220px_1fr] gap-3"><div className="bg-white rounded-2xl p-3 shadow-sm space-y-2">{matches.map(m => <button key={m.id} onClick={()=>setActiveId(m.id)} className={'w-full text-left rounded-xl px-2 py-2 ' + (m.id===activeId?'bg-cyan-50':'bg-slate-50')}><div className="font-medium">{m.propertyTitle}</div><div className="text-xs">{m.status}</div></button>)}</div><div className="bg-white rounded-2xl p-3 shadow-sm">{active ? <><div className="space-y-2 mb-3">{active.messages.map(msg => <div key={msg.id} className="bg-slate-100 rounded px-2 py-1 text-sm">{msg.body}</div>)}</div><form onSubmit={send} className="flex gap-2"><input className="flex-1 border rounded-xl px-3 py-2" value={text} onChange={e=>setText(e.target.value)} /><button className="px-3 py-2 rounded-xl bg-cyan-500 text-white">Send</button></form><button onClick={view} className="mt-2 px-3 py-2 rounded-xl bg-amber-400">Mark property viewed</button></> : 'No matches yet.'}</div></div></div>
    }

    const _setPageRef = { fn: null };
    window.__setPage = (p) => _setPageRef.fn && _setPageRef.fn(p);

    function Root() {
      const [page, setPage] = useState('home');
      _setPageRef.fn = setPage;
      return <App />;
    }

    ReactDOM.createRoot(document.getElementById('root')).render(<App />);
  </script>
</body>
</html>`;
}

async function handleApi(req, res, urlObj) {
  try {
    if (req.method === 'GET' && urlObj.pathname === '/api/health') {
      return json(res, 200, { ok: true });
    }

    if (req.method === 'POST' && urlObj.pathname === '/api/auth/register') {
      const body = await parseBody(req);
      if (!body.name || !body.email || !body.password || !['buyer', 'seller'].includes(body.role)) {
        return json(res, 400, { message: 'Invalid input' });
      }
      if (db.users.some((u) => u.email.toLowerCase() === String(body.email).toLowerCase())) {
        return json(res, 409, { message: 'Email already in use' });
      }
      const user = { id: id(), name: body.name, email: String(body.email).toLowerCase(), password: body.password, role: body.role, createdAt: nowIso(), updatedAt: nowIso() };
      db.users.push(user);
      if (user.role === 'seller') getOrCreateSellerSettings(user.id);
      const token = id() + id();
      sessions.set(token, { id: user.id, role: user.role, email: user.email, name: user.name });
      return json(res, 201, { token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
    }

    if (req.method === 'POST' && urlObj.pathname === '/api/auth/login') {
      const body = await parseBody(req);
      const user = db.users.find((u) => u.email === String(body.email || '').toLowerCase() && u.password === body.password);
      if (!user) return json(res, 401, { message: 'Invalid credentials' });
      const token = id() + id();
      sessions.set(token, { id: user.id, role: user.role, email: user.email, name: user.name });
      return json(res, 200, { token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
    }

    const user = getAuthUser(req);
    if (!user) return json(res, 401, { message: 'Unauthorized' });

    if (req.method === 'POST' && urlObj.pathname === '/api/buyer/profile') {
      if (user.role !== 'buyer') return json(res, 403, { message: 'Forbidden' });
      const body = await parseBody(req);
      const required = ['budgetMin', 'budgetMax', 'financingType', 'intent', 'timeline', 'requiredAmenities', 'incomeRange'];
      if (required.some((k) => body[k] === undefined)) return json(res, 400, { message: 'Invalid profile payload' });
      const qualificationScore = computeQualificationScore(body);
      const behaviourScore = 50;
      const strengthLabel = deriveStrengthLabel(qualificationScore, behaviourScore);
      let profile = db.buyerProfiles.find((p) => p.userId === user.id);
      if (!profile) {
        profile = { id: id(), userId: user.id, createdAt: nowIso() };
        db.buyerProfiles.push(profile);
      }
      Object.assign(profile, body, { qualificationScore, behaviourScore, strengthLabel, updatedAt: nowIso() });
      return json(res, 200, { profile: { budgetMin: profile.budgetMin, budgetMax: profile.budgetMax, financingType: profile.financingType, intent: profile.intent, timeline: profile.timeline, requiredAmenities: profile.requiredAmenities, incomeRange: profile.incomeRange } });
    }

    if (req.method === 'GET' && urlObj.pathname === '/api/buyer/feed') {
      if (user.role !== 'buyer') return json(res, 403, { message: 'Forbidden' });
      const profile = db.buyerProfiles.find((p) => p.userId === user.id);
      if (!profile) return json(res, 400, { message: 'Complete onboarding first' });
      const swipedIds = db.swipes.filter((s) => s.buyerId === user.id).map((s) => s.propertyId);
      const properties = db.properties.filter((p) =>
        !swipedIds.includes(p.id) &&
        p.price >= profile.budgetMin && p.price <= profile.budgetMax &&
        p.financingAccepted.includes(profile.financingType) &&
        p.intentSupported.includes(profile.intent) &&
        profile.requiredAmenities.every((a) => p.amenities.includes(a))
      );
      return json(res, 200, { properties });
    }

    if (req.method === 'POST' && urlObj.pathname === '/api/properties') {
      if (user.role !== 'seller') return json(res, 403, { message: 'Forbidden' });
      const body = await parseBody(req);
      const required = ['title', 'description', 'price', 'financingAccepted', 'intentSupported', 'amenities', 'location', 'images'];
      if (required.some((k) => body[k] === undefined)) return json(res, 400, { message: 'Invalid property payload' });
      const property = { id: id(), sellerId: user.id, ...body, createdAt: nowIso(), updatedAt: nowIso() };
      db.properties.push(property);
      return json(res, 201, { property });
    }

    if (req.method === 'GET' && urlObj.pathname === '/api/properties/mine') {
      if (user.role !== 'seller') return json(res, 403, { message: 'Forbidden' });
      const properties = db.properties.filter((p) => p.sellerId === user.id);
      return json(res, 200, { properties });
    }

    if (req.method === 'POST' && urlObj.pathname === '/api/swipe') {
      if (user.role !== 'buyer') return json(res, 403, { message: 'Forbidden' });
      const body = await parseBody(req);
      if (!body.propertyId || !['left', 'right'].includes(body.direction)) return json(res, 400, { message: 'Invalid swipe payload' });
      const property = db.properties.find((p) => p.id === body.propertyId);
      if (!property) return json(res, 404, { message: 'Property not found' });

      let swipe = db.swipes.find((s) => s.buyerId === user.id && s.propertyId === body.propertyId);
      if (!swipe) {
        swipe = { id: id(), buyerId: user.id, propertyId: body.propertyId, direction: body.direction, createdAt: nowIso(), updatedAt: nowIso() };
        db.swipes.push(swipe);
      } else {
        swipe.direction = body.direction;
        swipe.updatedAt = nowIso();
      }

      if (body.direction === 'right') {
        let interest = db.interests.find((i) => i.buyerId === user.id && i.propertyId === body.propertyId);
        if (!interest) {
          interest = { id: id(), buyerId: user.id, propertyId: body.propertyId, status: 'open', createdAt: nowIso(), updatedAt: nowIso() };
          db.interests.push(interest);
        } else {
          interest.status = 'open'; interest.updatedAt = nowIso();
        }
        applyAutomaticDecision(interest);
      }
      return json(res, 200, { swipe });
    }

    if (req.method === 'GET' && urlObj.pathname === '/api/seller/interests') {
      if (user.role !== 'seller') return json(res, 403, { message: 'Forbidden' });
      const settings = getOrCreateSellerSettings(user.id);
      const propertyIds = db.properties.filter((p) => p.sellerId === user.id).map((p) => p.id);
      const interests = db.interests.filter((i) => propertyIds.includes(i.propertyId) && i.status === 'open');
      const out = interests.map((interest) => {
        const buyer = db.users.find((u) => u.id === interest.buyerId);
        const profile = db.buyerProfiles.find((p) => p.userId === interest.buyerId);
        const property = db.properties.find((p) => p.id === interest.propertyId);
        if (!buyer || !profile || !property) return null;
        if (rank[profile.strengthLabel] < rank[settings.minStrengthLabel]) return null;
        return { interestId: interest.id, propertyTitle: property.title, buyerName: buyer.name, intent: profile.intent, timeline: profile.timeline, strengthLabel: profile.strengthLabel };
      }).filter(Boolean);
      return json(res, 200, { interests: out });
    }

    if (req.method === 'GET' && urlObj.pathname === '/api/seller/settings') {
      if (user.role !== 'seller') return json(res, 403, { message: 'Forbidden' });
      return json(res, 200, { settings: getOrCreateSellerSettings(user.id) });
    }

    if (req.method === 'POST' && urlObj.pathname === '/api/seller/settings') {
      if (user.role !== 'seller') return json(res, 403, { message: 'Forbidden' });
      const body = await parseBody(req);
      if (!['strong', 'good', 'weak'].includes(body.minStrengthLabel)) return json(res, 400, { message: 'Invalid settings payload' });
      const settings = getOrCreateSellerSettings(user.id);
      settings.minStrengthLabel = body.minStrengthLabel;
      settings.autoAcceptStrong = !!body.autoAcceptStrong;
      settings.autoRejectWeak = !!body.autoRejectWeak;
      settings.updatedAt = nowIso();
      return json(res, 200, { settings });
    }

    const acceptReject = urlObj.pathname.match(/^\/api\/seller\/match\/([^/]+)\/(accept|reject)$/);
    if (req.method === 'POST' && acceptReject) {
      if (user.role !== 'seller') return json(res, 403, { message: 'Forbidden' });
      const interestId = acceptReject[1];
      const action = acceptReject[2];
      const interest = db.interests.find((i) => i.id === interestId);
      if (!interest) return json(res, 404, { message: 'Interest not found' });
      const property = db.properties.find((p) => p.id === interest.propertyId);
      if (!property || property.sellerId !== user.id) return json(res, 403, { message: 'Forbidden' });

      if (action === 'reject') {
        interest.status = 'rejected';
        let match = db.matches.find((m) => m.buyerId === interest.buyerId && m.propertyId === interest.propertyId);
        if (!match) {
          match = { id: id(), buyerId: interest.buyerId, sellerId: user.id, propertyId: interest.propertyId, status: 'rejected', messages: [], createdAt: nowIso(), updatedAt: nowIso() };
          db.matches.push(match);
        } else {
          match.status = 'rejected'; match.updatedAt = nowIso();
        }
        return json(res, 200, { ok: true });
      }

      const profile = db.buyerProfiles.find((p) => p.userId === interest.buyerId);
      const settings = getOrCreateSellerSettings(user.id);
      if (!profile) return json(res, 400, { message: 'Buyer profile missing' });
      if (rank[profile.strengthLabel] < rank[settings.minStrengthLabel]) return json(res, 400, { message: 'Buyer below minimum strength setting' });

      interest.status = 'accepted';
      let match = db.matches.find((m) => m.buyerId === interest.buyerId && m.propertyId === interest.propertyId);
      if (!match) {
        match = { id: id(), buyerId: interest.buyerId, sellerId: user.id, propertyId: interest.propertyId, status: 'open', messages: [], createdAt: nowIso(), updatedAt: nowIso() };
        db.matches.push(match);
      } else {
        match.status = 'open'; match.updatedAt = nowIso();
      }
      return json(res, 200, { match });
    }

    if (req.method === 'GET' && urlObj.pathname === '/api/matches') {
      const matches = db.matches.filter((m) => (user.role === 'buyer' ? m.buyerId === user.id : m.sellerId === user.id)).map((m) => {
        const property = db.properties.find((p) => p.id === m.propertyId);
        return { id: m.id, propertyTitle: property ? property.title : 'Property', status: m.status, messages: m.messages };
      });
      return json(res, 200, { matches });
    }

    const messageMatch = urlObj.pathname.match(/^\/api\/match\/([^/]+)\/message$/);
    if (req.method === 'POST' && messageMatch) {
      const match = db.matches.find((m) => m.id === messageMatch[1]);
      if (!match) return json(res, 404, { message: 'Match not found' });
      if (![match.buyerId, match.sellerId].includes(user.id)) return json(res, 403, { message: 'Forbidden' });
      const body = await parseBody(req);
      if (!body.body || String(body.body).trim().length < 1) return json(res, 400, { message: 'Invalid message payload' });
      const hadNoMessages = match.messages.length === 0;
      const msg = { id: id(), senderId: user.id, body: String(body.body), createdAt: nowIso() };
      match.messages.push(msg);
      match.updatedAt = nowIso();

      if (user.id === match.buyerId) {
        if (hadNoMessages) {
          const hoursToReply = (Date.now() - new Date(match.createdAt).getTime()) / 36e5;
          db.behaviourEvents.push({ id: id(), buyerId: match.buyerId, matchId: match.id, type: 'first_reply', metadata: { hoursToReply }, createdAt: nowIso() });
        }
        db.behaviourEvents.push({ id: id(), buyerId: match.buyerId, matchId: match.id, type: 'message', metadata: { length: msg.body.length }, createdAt: nowIso() });
        refreshBuyerStrength(match.buyerId);
      }
      return json(res, 200, { match });
    }

    const viewMatch = urlObj.pathname.match(/^\/api\/match\/([^/]+)\/view-confirmed$/);
    if (req.method === 'POST' && viewMatch) {
      const match = db.matches.find((m) => m.id === viewMatch[1]);
      if (!match) return json(res, 404, { message: 'Match not found' });
      if (user.id !== match.buyerId) return json(res, 403, { message: 'Only buyer can confirm viewing' });
      db.behaviourEvents.push({ id: id(), buyerId: match.buyerId, matchId: match.id, type: 'view_confirmed', metadata: {}, createdAt: nowIso() });
      refreshBuyerStrength(match.buyerId);
      return json(res, 200, { ok: true });
    }

    return json(res, 404, { message: 'API route not found' });
  } catch (error) {
    return json(res, 500, { message: error.message || 'Server error' });
  }
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host}`);

  if (urlObj.pathname.startsWith('/api/')) {
    return handleApi(req, res, urlObj);
  }

  if (req.method === 'GET' && urlObj.pathname === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(indexHtml());
    return;
  }

  if (req.method === 'GET' && urlObj.pathname === '/favicon.ico') {
    res.writeHead(204);
    res.end();
    return;
  }

  res.writeHead(302, { Location: '/' });
  res.end();
});

server.listen(PORT, () => {
  console.log(`Real.ai zero-install server running on http://localhost:${PORT}`);
});
