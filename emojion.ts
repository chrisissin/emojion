import React, { useEffect, useMemo, useState } from "react";

/**
 * Community Mood MVP – React UI Prototype
 *
 * New in this revision
 * - Optional text note in Check‑in (saved as `note`)
 * - Simple email login UI (fake local flow) matching the earlier suggestion
 * - Minimal client “API” helpers you can swap to a GCP backend
 * - Inline backend sketch (Express + Firestore on Cloud Run) at bottom comment
 */

// ---------- Types ----------
const TABS = ["📝 Check-in", "😊 My Emo"] as const;

type Checkin = {
  ts: string;
  emo: number;
  activities: string[];
  note?: string; // NEW: optional text note
  groupId?: string;
  user?: string; // email (if logged in)
};

type Bucket = { label: string; value: number; ghost?: boolean; hour?: number };

// ---------- Constants ----------
const DEFAULT_ACTIVITIES = [
  { label: "Workout", emoji: "💪" },
  { label: "Study", emoji: "📚" },
  { label: "Work", emoji: "💻" },
  { label: "Social", emoji: "🗨️" },
  { label: "Commute", emoji: "🚌" },
  { label: "Meditate", emoji: "🧘" },
  { label: "Eat", emoji: "🍔" },
  { label: "Nap", emoji: "😴" },
  { label: "Game", emoji: "🎮" },
  { label: "Learn", emoji: "🧑‍🎓" },
];

// ---------- Tiny client “API” helpers ----------
// Swap these to real endpoints when you wire the backend.
const api = {
  async saveCheckin(c: Checkin) {
    // For now, store locally; backend section below shows real API
    const list = JSON.parse(localStorage.getItem("emo_checkins") || "[]");
    list.push(c);
    localStorage.setItem("emo_checkins", JSON.stringify(list));
    return c;
  },
  async loadCheckins(): Promise<Checkin[]> {
    return JSON.parse(localStorage.getItem("emo_checkins") || "[]");
  },
};

// ---------- UI Primitives ----------
function Tag({ selected, children, onClick }: any) {
  return (
    <button
      onClick={onClick}
      className={
        "px-3 py-2 rounded-full text-base transition active:scale-[0.98] " +
        (selected ? "bg-yellow-300 text-black" : "bg-gray-100 text-gray-800 hover:bg-yellow-100")
      }
    >
      {children}
    </button>
  );
}

function Card({ title, children, right }: any) {
  return (
    <div className="w-full rounded-2xl border border-yellow-200 bg-white p-4 shadow-md">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-base font-bold text-gray-900">{title}</h3>
        {right}
      </div>
      <div>{children}</div>
    </div>
  );
}

function SectionHeader({ children }: any) {
  return <h2 className="mb-3 text-lg font-bold text-gray-900">{children}</h2>;
}

function PrimaryButton({ children, onClick, disabled }: any) {
  return (
    <button
      className={`rounded-xl px-4 py-2 text-white font-semibold shadow-sm transition active:scale-[0.98] ${
        disabled ? "bg-gray-300" : "bg-yellow-400 hover:bg-yellow-500"
      }`}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

function GhostButton({ children, onClick }: any) {
  return (
    <button
      className="rounded-xl px-3 py-2 text-gray-800 hover:bg-gray-100 border border-gray-200"
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function KPI({ label, value, sub }: any) {
  return (
    <div className="flex flex-col items-start">
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-sm text-gray-600">{label}</div>
      {sub && <div className="mt-1 text-xs text-gray-400">{sub}</div>}
    </div>
  );
}

// ---------- Charts ----------
function BarRowItem({ b, max, ghostHint, onGhostClick }: { b: Bucket; max: number; ghostHint?: boolean; onGhostClick?: (hour: number) => void }) {
  return (
    <div className="flex items-center gap-2">
      <div className="w-24 text-xs text-gray-600">{b.label}</div>
      <div className="h-3 flex-1 rounded bg-gray-100">
        <div
          className={`h-3 rounded ${b.ghost ? "bg-gray-300" : "bg-yellow-400"} ${b.ghost && ghostHint && onGhostClick ? "cursor-pointer" : ""}`}
          style={{ width: `${((b.value || 0) / max) * 100}%`, minWidth: b.ghost && ghostHint ? 8 : undefined }}
          title={b.ghost && ghostHint ? "+ check-in" : undefined}
          onClick={() => {
            if (b.ghost && ghostHint && onGhostClick && b.hour !== undefined) onGhostClick(b.hour);
          }}
        />
      </div>
      <div className="w-10 text-right text-xs text-gray-600">{b.value || (b.ghost && ghostHint ? "+" : 0)}</div>
    </div>
  );
}

function BarRow({ buckets = [], ghostHint = false, onGhostClick }: { buckets: Bucket[]; ghostHint?: boolean; onGhostClick?: (hour: number) => void }) {
  const max = Math.max(1, ...buckets.map((b: any) => b.value));
  return (
    <div className="space-y-2">
      {buckets.map((b: Bucket, i: number) => (
        <BarRowItem key={`${b.label}-${i}`} b={b} max={max} ghostHint={ghostHint} onGhostClick={onGhostClick} />
      ))}
    </div>
  );
}

function Sparkline({ values = [], height = 40 }: any) {
  const width = 220;
  if (!values.length) return null;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const points = values.map((v: number, i: number) => {
    const x = (i / (values.length - 1)) * width;
    const y = height - ((v - min) / (max - min || 1)) * (height - 6) - 3;
    return `${x},${y}`;
  });
  return (
    <svg width={width} height={height} className="text-yellow-500">
      <polyline fill="none" stroke="currentColor" strokeWidth="3" points={points.join(" ")} />
    </svg>
  );
}

// ---------- Helpers ----------
function labelForHour(h: number) {
  const ampm = h >= 12 ? "pm" : "am";
  const hr = ((h + 11) % 12) + 1;
  return `${hr}${ampm}`;
}

function makeLocalDateFromISO(dateISO: string, hour: number) {
  const [y, m, d] = dateISO.split("-").map((x) => parseInt(x, 10));
  return new Date(y, (m || 1) - 1, d || 1, hour, 0, 0, 0);
}

function normalizeDateStr(d: string | Date): string {
  const dt = typeof d === "string" ? new Date(d) : d;
  return dt.toISOString().slice(0, 10);
}

function isSameLocalDay(a: Date | string, b: Date | string) {
  return normalizeDateStr(a) === normalizeDateStr(b);
}

function getHourSlotsForDay(selectedDate: string | Date, now: Date = new Date()): number[] {
  const isToday = isSameLocalDay(selectedDate, now);
  if (!isToday) return Array.from({ length: 24 }, (_, h) => h);
  const slots: number[] = [];
  for (let i = 11; i >= 0; i--) {
    const h = new Date(now.getTime() - i * 60 * 60 * 1000).getHours();
    slots.push(h);
  }
  return Array.from(new Set(slots));
}

function buildHourlyBucketsForDay(
  checkins: Checkin[],
  selectedDateISO: string | Date,
  all12h: boolean,
  now: Date = new Date()
): Bucket[] {
  const map = new Map<number, { sum: number; n: number }>();
  const selectedDateStr = normalizeDateStr(selectedDateISO);
  checkins.forEach((c) => {
    const d = new Date(c.ts);
    const iso = normalizeDateStr(d);
    if (iso !== selectedDateStr) return;
    const h = d.getHours();
    if (!map.has(h)) map.set(h, { sum: 0, n: 0 });
    const e = map.get(h)!;
    e.sum += c.emo;
    e.n += 1;
  });

  const HOUR_SLOTS = getHourSlotsForDay(selectedDateISO, now);
  const raw: Bucket[] = HOUR_SLOTS.map((h) => {
    const entry = map.get(h);
    return entry
      ? { label: labelForHour(h), value: +(entry.sum / entry.n).toFixed(2), hour: h }
      : { label: labelForHour(h), value: 0, ghost: true, hour: h };
  });

  return all12h ? raw : raw.filter((b) => !b.ghost);
}

// ---------- Auth (very simple local email flow) ----------
function LoginCard({ onAuthed }: { onAuthed: (email: string) => void }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");

  useEffect(() => {
    const saved = localStorage.getItem("emo_user_email");
    if (saved) onAuthed(saved);
  }, [onAuthed]);

  const sendCode = () => {
    if (!email.includes("@")) return alert("Enter a valid email");
    // In production, call backend /auth/request-code. Here we simulate.
    localStorage.setItem("emo_login_code", "123456");
    setSent(true);
    alert("Demo: Your code is 123456 (simulated)");
  };

  const verify = () => {
    const ok = code === localStorage.getItem("emo_login_code");
    if (!ok) return alert("Invalid code");
    localStorage.setItem("emo_user_email", email);
    onAuthed(email);
  };

  return (
    <Card title="Sign in" right={null}>
      <div className="space-y-3">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="w-full rounded border border-gray-300 px-3 py-2"
        />
        {!sent ? (
          <PrimaryButton onClick={sendCode}>Send code</PrimaryButton>
        ) : (
          <div className="space-y-3">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="6‑digit code"
              className="w-full rounded border border-gray-300 px-3 py-2"
            />
            <div className="flex gap-2">
              <GhostButton onClick={() => setSent(false)}>Back</GhostButton>
              <PrimaryButton onClick={verify}>Verify</PrimaryButton>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}

// ---------- Screens ----------
function CheckInScreen({ onSubmit, preselected, onClearPreselected, user }: { onSubmit: (payload: { emo: number; activities: string[]; ts?: string; note?: string }) => void; preselected?: { dateISO: string; hour: number } | null; onClearPreselected: () => void; user?: string | null }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [emo, setEmo] = useState(3);
  const [note, setNote] = useState(""); // NEW

  const toggle = (a: string) => setSelected((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));

  const submit = () => {
    let ts: string | undefined;
    if (preselected) ts = makeLocalDateFromISO(preselected.dateISO, preselected.hour).toISOString();
    onSubmit({ emo, activities: selected, ts, note: note.trim() || undefined });
    setSelected([]);
    setNote("");
  };

  return (
    <div className="space-y-4">
      <SectionHeader>📝 Check-in</SectionHeader>
      {preselected && (
        <Card title="Preselected time" right={<GhostButton onClick={onClearPreselected}>Clear</GhostButton>}>
          <div className="text-sm">
            Logging for <b>{normalizeDateStr(preselected.dateISO)}</b> at <b>{labelForHour(preselected.hour)}</b>
          </div>
        </Card>
      )}
      <Card title="Pick your vibes">
        <div className="flex flex-wrap gap-2">
          {DEFAULT_ACTIVITIES.map((a) => (
            <Tag key={a.label} selected={selected.includes(a.label)} onClick={() => toggle(a.label)}>
              {a.emoji} {a.label}
            </Tag>
          ))}
        </div>
      </Card>
      <Card title="Emo scale">
        <div className="mb-3 flex justify-between text-2xl">
          <span>😫</span>
          <span>😐</span>
          <span>🙂</span>
          <span>😄</span>
          <span>🤩</span>
        </div>
        <input type="range" min={1} max={5} value={emo} onChange={(e) => setEmo(Number(e.target.value))} className="w-full accent-yellow-400" />
      </Card>
      <Card title="Optional note">
        <textarea
          placeholder="Anything to remember about this check‑in? (e.g., 'post‑lunch slump', 'rainy walk')"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          className="w-full rounded border border-gray-300 px-3 py-2"
        />
        <div className="mt-2 text-xs text-gray-500">Only you can see your notes.</div>
      </Card>
      <div className="flex justify-end gap-2">
        {preselected && <GhostButton onClick={onClearPreselected}>Cancel preselect</GhostButton>}
        <PrimaryButton onClick={submit}>{user ? "🚀 Submit" : "🚀 Submit (guest)"}</PrimaryButton>
      </div>
    </div>
  );
}

function MyEmoScreen({ checkins, onGhostCheck }: { checkins: Checkin[]; onGhostCheck: (dateISO: string, hour: number) => void }) {
  const [selectedDate, setSelectedDate] = useState<string>(() => new Date().toISOString().slice(0, 10));

  const dayCheckins = useMemo(
    () => checkins.filter((c) => new Date(c.ts).toISOString().slice(0, 10) === selectedDate),
    [checkins, selectedDate]
  );

  const buckets = useMemo(() => buildHourlyBucketsForDay(checkins, selectedDate, false), [checkins, selectedDate]);
  
  const isToday = isSameLocalDay(selectedDate, new Date());
  const showFullChart = !isToday || dayCheckins.length >= 4;

  const stats = useMemo(() => {
    const n = dayCheckins.length;
    const avg = n ? dayCheckins.reduce((s, c) => s + c.emo, 0) / n : 0;
    return { n, avg };
  }, [dayCheckins]);

  const last7DaysCheckins = useMemo(() => {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    return checkins.filter(c => new Date(c.ts) >= sevenDaysAgo);
  }, [checkins]);

  const last7DaysAverage = useMemo(() => {
    const dailyAverages = new Map<string, number>();
    const dailyCounts = new Map<string, number>();
    
    last7DaysCheckins.forEach(c => {
      const dateStr = normalizeDateStr(c.ts);
      dailyAverages.set(dateStr, (dailyAverages.get(dateStr) || 0) + c.emo);
      dailyCounts.set(dateStr, (dailyCounts.get(dateStr) || 0) + 1);
    });

    const averages: number[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = normalizeDateStr(d);
      const avg = dailyAverages.get(dateStr) / dailyCounts.get(dateStr) || 0;
      averages.push(avg);
    }
    return averages;
  }, [last7DaysCheckins]);

  const shiftDay = (delta: number) => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + delta);
    setSelectedDate(d.toISOString().slice(0, 10));
  };

  const handleGhostClick = (h: number) => onGhostCheck(selectedDate, h);

  const todayStr = new Date().toISOString().slice(0, 10);
  const showTrend = selectedDate !== todayStr || stats.n >= 2;

  return (
    <div className="space-y-4">
      <SectionHeader>🌈 My Emo</SectionHeader>

      <Card
        title="Pick a day"
        right={
          <div className="flex gap-2">
            <GhostButton onClick={() => shiftDay(-1)}>⬅️ Yesterday</GhostButton>
            <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className="rounded border border-gray-300 px-2 py-1 text-sm" />
            <GhostButton onClick={() => shiftDay(1)}>Tomorrow ➡️</GhostButton>
          </div>
        }
      >
        <div className="text-xs text-gray-500">Today: now → 12h ago • Other days: full 24h</div>
      </Card>

      <Card title="Quick stats">
        <div className="flex items-center justify-between">
          <KPI label="Avg emo" value={stats.avg ? stats.avg.toFixed(1) : "—"} />
          <KPI label="Check-ins" value={stats.n} />
          <div className="rounded-xl bg-yellow-50 px-3 py-2 text-sm text-gray-700">
            7-day
            <Sparkline values={last7DaysAverage} />
          </div>
        </div>
      </Card>

      {showTrend ? (
        <Card title={showFullChart ? (selectedDate === todayStr ? "Today’s Trend (12h)" : "Day Trend (24h)") : "Day Trend (compact)"}>
          <BarRow buckets={buckets} ghostHint={selectedDate === todayStr} onGhostClick={handleGhostClick} />
        </Card>
      ) : (
        <Card title="Today’s Trend">
          <div className="text-sm text-gray-500">
            Log at least <strong>2</strong> check-ins to see today’s trend.
          </div>
        </Card>
      )}
    </div>
  );
}

// ---------- Dev Tests runner ----------
function DevTests() {
  useEffect(() => {
    try {
      if (typeof window !== "undefined" && (window as any).__EMO_TESTS__ !== false) runDevTests();
    } catch (e) {
      console.warn("Dev tests error", e);
    }
  }, []);
  return null;
}

// ---------- Root App ----------
export default function App() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("📝 Check-in");
  const [user, setUser] = useState<string | null>(null);
  const [checkins, setCheckins] = useState<Checkin[]>([]);
  const [preselected, setPreselected] = useState<{ dateISO: string; hour: number } | null>(null);

  // Load persisted checkins
  useEffect(() => {
    api.loadCheckins().then(setCheckins);
  }, []);

  const submitCheckin = async ({ emo, activities, ts, note }: { emo: number; activities: string[]; ts?: string; note?: string }) => {
    const timestamp = ts || new Date().toISOString();
    const newCheckin: Checkin = { ts: timestamp, emo, activities, note, user: user || undefined };
    setCheckins((prev) => [...prev, newCheckin]);
    await api.saveCheckin(newCheckin);
    setTab("😊 My Emo");
    setPreselected(null);
  };

  return (
    <main className="mx-auto flex h-full max-w-md flex-col overflow-y-auto bg-gray-50 p-4 font-sans text-gray-900 md:h-auto md:min-h-screen">
      <header className="mb-4 flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Emo</h1>
        <div className="flex items-center gap-3">
          <div className="flex gap-2 rounded-lg bg-white p-1 shadow">
            {TABS.map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`rounded-md px-3 py-1 text-sm font-medium transition ${
                  tab === t ? "bg-gray-100 shadow-sm" : "text-gray-500 hover:bg-gray-50"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
          <div className="text-sm text-gray-600">
            {user ? (
              <span>
                {user} · <button className="underline" onClick={() => { localStorage.removeItem("emo_user_email"); setUser(null); }}>Sign out</button>
              </span>
            ) : null}
          </div>
        </div>
      </header>

      {!user && (
        <div className="mb-4">
          <LoginCard onAuthed={(email) => setUser(email)} />
        </div>
      )}

      {tab === "📝 Check-in" ? (
        <CheckInScreen user={user} onSubmit={submitCheckin} preselected={preselected} onClearPreselected={() => setPreselected(null)} />
      ) : (
        <MyEmoScreen checkins={checkins} onGhostCheck={(dateISO, hour) => { setPreselected({ dateISO, hour }); setTab("📝 Check-in"); }} />
      )}

      <DevTests />
    </main>
  );
}

// ---------- Dev test data and runner ----------
const testCheckins: Checkin[] = [
  { ts: "2025-09-14T15:00:00.000Z", emo: 4, activities: ["Work"] },
  { ts: "2025-09-14T17:00:00.000Z", emo: 3, activities: ["Social"] },
  { ts: "2025-09-14T19:00:00.000Z", emo: 5, activities: ["Game"] },
  { ts: "2025-09-13T01:00:00.000Z", emo: 2, activities: ["Study"] },
  { ts: "2025-09-13T05:00:00.000Z", emo: 3, activities: ["Workout"] },
  { ts: "2025-09-13T09:00:00.000Z", emo: 5, activities: ["Work"] },
  { ts: "2025-09-13T13:00:00.000Z", emo: 4, activities: ["Eat"] },
  { ts: "2025-09-13T17:00:00.000Z", emo: 3, activities: ["Social"] },
  { ts: "2025-09-13T21:00:00.000Z", emo: 5, activities: ["Game"] },
  { ts: "2025-09-13T12:00:00.000Z", emo: 3, activities: ["Commute"] },
  { ts: "2025-09-12T12:00:00.000Z", emo: 4, activities: ["Commute"] },
  { ts: "2025-09-11T12:00:00.000Z", emo: 5, activities: ["Commute"] },
  { ts: "2025-09-10T12:00:00.000Z", emo: 3, activities: ["Commute"] },
  { ts: "2025-09-09T12:00:00.000Z", emo: 2, activities: ["Commute"] },
  { ts: "2025-09-08T12:00:00.000Z", emo: 4, activities: ["Commute"] },
  { ts: "2025-09-07T12:00:00.000Z", emo: 5, activities: ["Commute"] },
];

function runDevTests() {
  const log = console.log;
  log("--- Running Dev Tests ---");
  const now = new Date("2025-09-14T19:00:00.000Z");

  log("\n--- getHourSlotsForDay Tests ---");
  const todaySlots = getHourSlotsForDay("2025-09-14", now);
  log("Today slots (last 12 hours):", todaySlots.join(", "));
  const yesterdaySlots = getHourSlotsForDay("2025-09-13", now);
  log("Yesterday slots (full 24 hours):", yesterdaySlots.length === 24 ? "OK" : "FAIL");

  log("\n--- buildHourlyBucketsForDay Tests ---");
  const dayBuckets = buildHourlyBucketsForDay(testCheckins, "2025-09-14", false, now);
  log("Today's buckets (compact):", dayBuckets.map((b) => `${b.label}: ${b.value}`));
  const fullDayBuckets = buildHourlyBucketsForDay(testCheckins, "2025-09-13", true, now);
  log("Yesterday's buckets (24h):", fullDayBuckets.length === 24 ? "OK" : "FAIL");
  log("Yesterday's bucket values:", fullDayBuckets.filter(b => !b.ghost).map(b => `${b.label}: ${b.value}`));

  log("\n--- App Component Initial State Test ---");
  const root = document.createElement("div");
  const TestApp = () => {
    const [tab] = useState<(typeof TABS)[number]>("📝 Check-in");
    return (
      <button onClick={() => console.log("Current tab:", tab)}>Test Tab</button>
    );
  };
  // ReactDOM.render(<TestApp />, root);
  // root.querySelector('button').click();

  log("--- Dev Tests Complete ---");
}

/* ------------------------------------------------------------------
    BACKEND SKETCH (Express + Firestore on Google Cloud Run)

    1) Firestore rules: restrict each user to their own docs

    2) Endpoints
    POST /auth/request-code { email } → send 6-digit code via email (e.g., Mailjet/SendGrid)
    POST /auth/verify { email, code } → returns { token } (JWT)
    GET  /checkins         (Auth) → list current user checkins
    POST /checkins { ts, emo, activities, note } (Auth) → create

    3) Sample server (TypeScript)

    import express from 'express';
    import cors from 'cors';
    import admin from 'firebase-admin';
    import jwt from 'jsonwebtoken';

    admin.initializeApp();
    const db = admin.firestore();
    const app = express();
    app.use(cors());
    app.use(express.json());

    const CODES = new Map<string,string>();

    app.post('/auth/request-code', async (req,res)=>{
      const { email } = req.body;
      if (!email) return res.status(400).send('email');
      const code = Math.floor(100000 + Math.random()*900000).toString();
      CODES.set(email, code);
      // TODO: send email via Mailjet/SendGrid
      res.json({ ok: true });
    });

    app.post('/auth/verify', async (req,res)=>{
      const { email, code } = req.body;
      if (!email || !code) return res.status(400).send('invalid');
      if (CODES.get(email) !== code) return res.status(401).send('bad code');
      const token = jwt.sign({ email }, process.env.JWT_SECRET!, { expiresIn: '30d' });
      res.json({ token });
    });

    function auth(req,res,next){
      const h = req.headers.authorization || '';
      const t = h.startsWith('Bearer ') ? h.slice(7) : '';
      try { (req as any).user = jwt.verify(t, process.env.JWT_SECRET!); next(); } catch { return res.status(401).end(); }
    }

    app.get('/checkins', auth, async (req,res)=>{
      const email = (req as any).user.email;
      const snap = await db.collection('checkins').where('user','==',email).orderBy('ts','desc').get();
      res.json(snap.docs.map(d=>({ id:d.id, ...d.data() })));
    });

    app.post('/checkins', auth, async (req,res)=>{
      const email = (req as any).user.email;
      const { ts, emo, activities, note } = req.body;
      const doc = { ts, emo, activities, note, user: email };
      const ref = await db.collection('checkins').add(doc);
      res.json({ id: ref.id, ...doc });
    });

    // Deploy
    // gcloud builds submit --tag gcr.io/PROJECT_ID/emo-api
    // gcloud run deploy emo-api --image gcr.io/PROJECT_ID/emo-api --region=REGION --allow-unauthenticated
    // (Then restrict with IAP or keep public and use JWTs)
------------------------------------------------------------------- */
