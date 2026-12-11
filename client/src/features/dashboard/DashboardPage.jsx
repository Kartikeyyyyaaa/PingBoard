import {
  Activity, ArrowUpRight, Check, Clock3, Globe2, Pause, Play,
  Plus, RefreshCw, Settings2, ShieldAlert, Trash2,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  createMonitor, deleteMonitor, getMonitorChecks, getMonitors, updateMonitor,
} from "../../api/monitors";
import { getDashboard, getPublicStatusSettings, updatePublicStatusSettings } from "../../api/reports";
import Button from "../../components/Button";
import ErrorBanner from "../../components/ErrorBanner";
import Modal from "../../components/Modal";
import Spinner from "../../components/Spinner";

const cardStyle = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";

function SummaryCard({ label, value, note, icon: Icon, tone = "indigo" }) {
  const tones = {
    indigo: "bg-indigo-50 text-indigo-600",
    emerald: "bg-emerald-50 text-emerald-600",
    rose: "bg-rose-50 text-rose-600",
    amber: "bg-amber-50 text-amber-600",
  };
  return (
    <div className={cardStyle}>
      <div className="flex items-start justify-between">
        <span className={`grid size-10 place-items-center rounded-xl ${tones[tone]}`}><Icon size={19} /></span>
        <span className="text-xs font-medium text-slate-400">{note}</span>
      </div>
      <p className="mt-5 text-3xl font-semibold tracking-tight text-slate-900">{value}</p>
      <p className="mt-1 text-sm text-slate-500">{label}</p>
    </div>
  );
}

function statusStyle(status) {
  if (status === "up") return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  if (status === "down") return "bg-rose-50 text-rose-700 ring-rose-200";
  return "bg-slate-100 text-slate-600 ring-slate-200";
}

function MonitorCard({ monitor, onToggle, onDelete }) {
  return (
    <article className={cardStyle}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ring-1 ${statusStyle(monitor.status)}`}>
              {monitor.status}
            </span>
            {!monitor.active && <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">Paused</span>}
          </div>
          <Link to={`/app/monitors/${monitor.id}`} className="mt-3 block truncate text-base font-semibold text-slate-900 hover:text-indigo-700">
            {monitor.name}
          </Link>
          <p className="mt-1 truncate text-sm text-slate-500">{monitor.url ?? monitor.normalizedUrl}</p>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => onToggle(monitor)} aria-label={monitor.active ? "Pause monitor" : "Resume monitor"} title={monitor.active ? "Pause" : "Resume"} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-indigo-700">
            {monitor.active ? <Pause size={17} /> : <Play size={17} />}
          </button>
          <button type="button" onClick={() => onDelete(monitor)} aria-label="Delete monitor" title="Delete" className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
            <Trash2 size={17} />
          </button>
        </div>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3">
        <div>
          <p className="text-xs text-slate-400">Sampled uptime</p>
          <p className="mt-1 text-sm font-semibold text-slate-800">{monitor.uptimePercent == null ? "—" : `${monitor.uptimePercent.toFixed(2)}%`}</p>
        </div>
        <div>
          <p className="text-xs text-slate-400">Last response</p>
          <p className="mt-1 text-sm font-semibold text-slate-800">{monitor.lastResponseTimeMs == null ? "—" : `${monitor.lastResponseTimeMs} ms`}</p>
        </div>
        <div>
          <p className="text-xs text-slate-400">Last checked</p>
          <p className="mt-1 text-sm font-semibold text-slate-800">{monitor.lastCheckedAt ? new Date(monitor.lastCheckedAt).toLocaleTimeString() : "Not checked yet"}</p>
        </div>
      </div>
      <Link to={`/app/monitors/${monitor.id}`} className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:text-indigo-700">
        View details <ArrowUpRight size={15} />
      </Link>
    </article>
  );
}

function MonitorForm({ onClose, onCreated }) {
  const [values, setValues] = useState({ name: "", url: "", intervalSeconds: 60, showOnStatusPage: false });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await createMonitor({ ...values, intervalSeconds: Number(values.intervalSeconds) });
      await onCreated();
      onClose();
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal title="Add a monitor" onClose={onClose}>
      <p className="mb-5 text-sm text-slate-500">PingBoard checks your endpoint on a schedule and opens an incident after repeated failures.</p>
      <ErrorBanner error={error} className="mb-4" />
      <form onSubmit={submit} className="space-y-4">
        <label className="block text-sm font-medium text-slate-700">Monitor name
          <input required maxLength={100} value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} placeholder="Production API" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" />
        </label>
        <label className="block text-sm font-medium text-slate-700">URL
          <input required type="url" value={values.url} onChange={(event) => setValues({ ...values, url: event.target.value })} placeholder="https://api.example.com/health" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" />
        </label>
        <label className="block text-sm font-medium text-slate-700">Check interval (seconds)
          <input required type="number" min="60" step="1" value={values.intervalSeconds} onChange={(event) => setValues({ ...values, intervalSeconds: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" />
          <span className="mt-1 block text-xs font-normal text-slate-400">Minimum interval is 60 seconds.</span>
        </label>
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3">
          <input type="checkbox" checked={values.showOnStatusPage} onChange={(event) => setValues({ ...values, showOnStatusPage: event.target.checked })} className="mt-1 size-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
          <span><span className="block text-sm font-medium text-slate-700">Show on public status page</span><span className="mt-1 block text-xs text-slate-500">Only visible if your public page is enabled.</span></span>
        </label>
        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={loading}>{loading ? "Adding…" : "Add monitor"}</Button>
        </div>
      </form>
    </Modal>
  );
}

function PublicSettings({ settings, refresh }) {
  const [open, setOpen] = useState(false);
  const [enabled, setEnabled] = useState(settings?.enabled ?? false);
  const [slug, setSlug] = useState(settings?.slug ?? "");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setEnabled(settings?.enabled ?? false);
    setSlug(settings?.slug ?? "");
  }, [settings]);

  const save = async (event) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await updatePublicStatusSettings({ enabled, ...(slug ? { slug } : {}) });
      await refresh();
      setOpen(false);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setBusy(false);
    }
  };

  const copyLink = async () => {
    await navigator.clipboard.writeText(`${window.location.origin}/status/${slug}`);
  };

  return (
    <>
      <div className={`${cardStyle} flex flex-wrap items-center justify-between gap-4`}>
        <div className="flex items-start gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-cyan-50 text-cyan-700"><Globe2 size={19} /></span>
          <div>
            <h2 className="font-semibold text-slate-900">Public status page</h2>
            <p className="mt-1 text-sm text-slate-500">{settings?.enabled ? `Enabled at /status/${settings.slug}` : "Share a read-only view of selected monitors."}</p>
          </div>
        </div>
        <div className="flex gap-2">
          {settings?.enabled && settings?.slug && (
            <>
              <Button variant="secondary" onClick={copyLink}><Check size={15} /> Copy link</Button>
              <a href={`/status/${settings.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Open</a>
            </>
          )}
          <Button variant="secondary" onClick={() => setOpen(true)}><Settings2 size={16} /> Settings</Button>
        </div>
      </div>
      {open && (
        <Modal title="Public status settings" onClose={() => setOpen(false)}>
          <ErrorBanner error={error} className="mb-4" />
          <form onSubmit={save} className="space-y-5">
            <label className="block text-sm font-medium text-slate-700">Public page slug
              <span className="mt-2 flex items-center rounded-xl border border-slate-200 px-4 focus-within:border-indigo-500 focus-within:ring-4 focus-within:ring-indigo-100">
                <span className="text-sm text-slate-400">/status/</span>
                <input required={enabled} value={slug} onChange={(event) => setSlug(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} className="min-w-0 flex-1 border-0 py-3 pl-1 outline-none focus:ring-0" placeholder="your-company" />
              </span>
            </label>
            <label className="flex items-center justify-between rounded-xl border border-slate-200 p-4">
              <span><span className="block text-sm font-medium text-slate-800">Enable public page</span><span className="mt-1 block text-xs text-slate-500">Only monitors explicitly published will appear.</span></span>
              <input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} className="size-5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
            </label>
            <div className="flex justify-end gap-3">
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save settings"}</Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

export default function DashboardPage() {
  const [dashboard, setDashboard] = useState(null);
  const [settings, setSettings] = useState(null);
  const [error, setError] = useState(null);
  const [settingsError, setSettingsError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(async (quiet = false) => {
    if (!quiet) setRefreshing(true);
    try {
      const [dashboardData, publicSettings, monitorRecords] = await Promise.all([
        getDashboard(),
        getPublicStatusSettings(),
        getMonitors(),
      ]);
      const metadata = new Map(monitorRecords.map((monitor) => [String(monitor._id ?? monitor.id), monitor]));
      const recentChecks = await Promise.all(dashboardData.monitors.map(async (monitor) => {
        try {
          const result = await getMonitorChecks(monitor.id, { page: 1, limit: 1 });
          return [String(monitor.id), result.checks?.[0] ?? null];
        } catch {
          return [String(monitor.id), null];
        }
      }));
      const latestCheckById = new Map(recentChecks);
      setDashboard({
        ...dashboardData,
        monitors: dashboardData.monitors.map((monitor) => ({
          ...metadata.get(String(monitor.id)),
          ...monitor,
          id: String(monitor.id),
          url: metadata.get(String(monitor.id))?.normalizedUrl,
          lastResponseTimeMs: latestCheckById.get(String(monitor.id))?.responseTimeMs ?? null,
        })),
      });
      setSettings(publicSettings);
      setError(null);
      setSettingsError(null);
    } catch (requestError) {
      if (requestError.response?.config?.url?.includes("public-status")) setSettingsError(requestError);
      else setError(requestError);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(() => refresh(true), 15_000);
    return () => clearInterval(timer);
  }, [refresh]);

  const monitors = dashboard?.monitors ?? [];
  const stats = dashboard?.stats ?? {};
  const handleToggle = async (monitor) => {
    try {
      await updateMonitor(monitor.id, { active: !monitor.active });
      await refresh(true);
    } catch (requestError) {
      setError(requestError);
    }
  };
  const handleDelete = async (monitor) => {
    if (!window.confirm(`Delete "${monitor.name}"? Its history will be retained.`)) return;
    try {
      await deleteMonitor(monitor.id);
      await refresh(true);
    } catch (requestError) {
      setError(requestError);
    }
  };

  if (loading) return <Spinner label="Loading your monitors…" />;

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-indigo-600">OVERVIEW</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-950">Dashboard</h1>
          <p className="mt-2 text-sm text-slate-500">A live view of your services and recent health.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => refresh()} disabled={refreshing}>
            <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} /> Refresh
          </Button>
          <Button onClick={() => setShowAdd(true)}><Plus size={17} /> Add monitor</Button>
        </div>
      </div>
      <ErrorBanner error={error} />
      <ErrorBanner error={settingsError} />
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label="Total monitors" value={stats.monitorCount ?? monitors.length} note="All services" icon={Activity} />
        <SummaryCard label="Operational / up" value={stats.upCount ?? 0} note="Current status" icon={Check} tone="emerald" />
        <SummaryCard label="Down / incidents" value={stats.downCount ?? 0} note="Needs attention" icon={ShieldAlert} tone="rose" />
        <SummaryCard label="Overall uptime" value={stats.sampledUptimePercent == null ? "—" : `${stats.sampledUptimePercent.toFixed(2)}%`} note="Last 24 hours" icon={Clock3} tone="amber" />
      </section>
      <PublicSettings settings={settings} refresh={() => refresh(true)} />
      <section>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Your monitors</h2>
            <p className="mt-1 text-sm text-slate-500">Status refreshes automatically every 15 seconds.</p>
          </div>
          <span className="hidden items-center gap-2 text-xs text-slate-400 sm:flex"><span className="size-2 rounded-full bg-emerald-500" /> Live updates</span>
        </div>
        {monitors.length === 0 ? (
          <div className={`${cardStyle} grid justify-items-center py-14 text-center`}>
            <span className="grid size-14 place-items-center rounded-2xl bg-indigo-50 text-indigo-600"><Activity size={24} /></span>
            <h3 className="mt-4 font-semibold text-slate-900">No monitors yet</h3>
            <p className="mt-1 max-w-sm text-sm text-slate-500">Add your first URL and PingBoard will start tracking its availability.</p>
            <Button onClick={() => setShowAdd(true)} className="mt-5"><Plus size={16} /> Add your first monitor</Button>
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {monitors.map((monitor) => (
              <MonitorCard key={monitor.id} monitor={monitor} onToggle={handleToggle} onDelete={handleDelete} />
            ))}
          </div>
        )}
      </section>
      {showAdd && <MonitorForm onClose={() => setShowAdd(false)} onCreated={() => refresh(true)} />}
    </div>
  );
}
