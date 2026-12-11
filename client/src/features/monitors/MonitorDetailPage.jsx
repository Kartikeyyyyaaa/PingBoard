import { ArrowLeft, Clock3, ExternalLink, Globe2, Timer } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { getMonitor, getMonitorChecks, getMonitorIncidents } from "../../api/monitors";
import ErrorBanner from "../../components/ErrorBanner";
import Spinner from "../../components/Spinner";

function duration(milliseconds) {
  if (milliseconds == null) return "Ongoing";
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remaining = seconds % 60;
  if (hours) return `${hours}h ${minutes}m`;
  if (minutes) return `${minutes}m ${remaining}s`;
  return `${remaining}s`;
}

function CheckTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const check = payload[0].payload;
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-lg">
      <p className="font-semibold text-slate-800">{new Date(check.checkedAt).toLocaleString()}</p>
      <p className={check.success ? "mt-1 text-emerald-700" : "mt-1 text-rose-700"}>{check.success ? "Successful" : "Failed"}{check.statusCode ? ` · HTTP ${check.statusCode}` : ""}</p>
      <p className="mt-1 text-slate-500">{check.responseTimeMs} ms</p>
    </div>
  );
}

export default function MonitorDetailPage() {
  const { id } = useParams();
  const [monitor, setMonitor] = useState(null);
  const [checks, setChecks] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const [monitorData, checkData, incidentData] = await Promise.all([
        getMonitor(id),
        getMonitorChecks(id, { page: 1, limit: 50 }),
        getMonitorIncidents(id, { page: 1, limit: 50 }),
      ]);
      setMonitor(monitorData);
      setChecks(checkData.checks ?? []);
      setIncidents(incidentData.incidents ?? []);
      setError(null);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const chartData = useMemo(() => [...checks]
    .filter((check) => Number.isFinite(check.responseTimeMs))
    .reverse()
    .map((check) => ({
      ...check,
      label: new Date(check.checkedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    })), [checks]);

  if (loading) return <Spinner label="Loading monitor…" />;
  if (error || !monitor) {
    return (
      <div className="space-y-4">
        <Link to="/app/dashboard" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-indigo-700"><ArrowLeft size={16} /> Dashboard</Link>
        <ErrorBanner error={error ?? new Error("Monitor not found")} />
      </div>
    );
  }

  const status = monitor.lastStatus ?? "pending";
  return (
    <div className="space-y-6">
      <Link to="/app/dashboard" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-indigo-700"><ArrowLeft size={16} /> Back to dashboard</Link>
      <ErrorBanner error={error} />
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${status === "up" ? "bg-emerald-50 text-emerald-700" : status === "down" ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-600"}`}>{status}</span>
              {!monitor.active && <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">Paused</span>}
            </div>
            <h1 className="mt-3 truncate text-3xl font-semibold tracking-tight text-slate-950">{monitor.name}</h1>
            <p className="mt-2 flex items-center gap-2 truncate text-sm text-slate-500"><Globe2 size={15} />{monitor.normalizedUrl}</p>
          </div>
          <a href={monitor.normalizedUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50">
            Open endpoint <ExternalLink size={15} />
          </a>
        </div>
        <div className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-3">
          <div className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-lg bg-indigo-50 text-indigo-600"><Timer size={17} /></span><div><p className="text-xs text-slate-400">Check interval</p><p className="mt-0.5 text-sm font-semibold">{monitor.intervalSeconds}s</p></div></div>
          <div className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-lg bg-cyan-50 text-cyan-600"><Clock3 size={17} /></span><div><p className="text-xs text-slate-400">Last checked</p><p className="mt-0.5 text-sm font-semibold">{monitor.lastCheckedAt ? new Date(monitor.lastCheckedAt).toLocaleString() : "Not checked yet"}</p></div></div>
          <div><p className="text-xs text-slate-400">Monitor created</p><p className="mt-2 text-sm font-semibold">{monitor.createdAt ? new Date(monitor.createdAt).toLocaleDateString() : "—"}</p></div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5">
          <h2 className="text-lg font-semibold">Response-time history</h2>
          <p className="mt-1 text-sm text-slate-500">Recent checks, newest values appear on the right.</p>
        </div>
        {chartData.length ? (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <defs><linearGradient id="responseGradient" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#6366f1" stopOpacity={0.25} /><stop offset="100%" stopColor="#6366f1" stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid stroke="#e2e8f0" strokeDasharray="4 4" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={24} />
                <YAxis unit=" ms" tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip content={<CheckTooltip />} />
                <Area type="monotone" dataKey="responseTimeMs" stroke="#6366f1" strokeWidth={2.5} fill="url(#responseGradient)" activeDot={{ r: 5 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : <p className="rounded-xl bg-slate-50 py-12 text-center text-sm text-slate-500">Response-time history will appear after the first check.</p>}
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.4fr_0.8fr]">
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-semibold">Recent checks</h2></div>
          {checks.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-400"><tr><th className="px-5 py-3 font-semibold">Result</th><th className="px-5 py-3 font-semibold">HTTP</th><th className="px-5 py-3 font-semibold">Response</th><th className="px-5 py-3 font-semibold">Checked</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {checks.map((check) => (
                    <tr key={check._id}>
                      <td className="px-5 py-3"><span className={`inline-flex items-center gap-2 font-medium ${check.success ? "text-emerald-700" : "text-rose-700"}`}><span className={`size-2 rounded-full ${check.success ? "bg-emerald-500" : "bg-rose-500"}`} />{check.success ? "Success" : "Failure"}{check.failureReason ? ` · ${check.failureReason}` : ""}</span></td>
                      <td className="px-5 py-3 text-slate-600">{check.statusCode ?? "—"}</td>
                      <td className="px-5 py-3 text-slate-600">{check.responseTimeMs} ms</td>
                      <td className="px-5 py-3 text-slate-500">{new Date(check.checkedAt).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="p-8 text-center text-sm text-slate-500">No checks recorded yet.</p>}
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold">Incident history</h2>
          {incidents.length ? (
            <div className="mt-4 space-y-3">
              {incidents.map((incident) => (
                <div key={incident._id} className="rounded-xl border border-slate-100 p-4">
                  <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${incident.state === "open" ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}>{incident.state}</span>
                  <p className="mt-3 text-sm font-medium text-slate-800">Started {new Date(incident.startedAt).toLocaleString()}</p>
                  <p className="mt-1 text-xs text-slate-500">{incident.downtimeMs == null ? "Ongoing" : `Downtime ${duration(incident.downtimeMs)}`}</p>
                </div>
              ))}
            </div>
          ) : <p className="mt-4 text-sm text-slate-500">No incidents for this monitor.</p>}
        </section>
      </div>
    </div>
  );
}
