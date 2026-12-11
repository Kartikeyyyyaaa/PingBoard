import { CheckCircle2, Clock3, Siren } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getMonitors } from "../../api/monitors";
import { getIncidents } from "../../api/reports";
import ErrorBanner from "../../components/ErrorBanner";
import Spinner from "../../components/Spinner";

function formatDuration(milliseconds) {
  if (milliseconds == null) return "Ongoing";
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  if (days) return `${days}d ${hours}h`;
  if (hours) return `${hours}h ${minutes}m`;
  return `${minutes}m ${totalSeconds % 60}s`;
}

function ongoingDuration(startedAt) {
  return formatDuration(Date.now() - new Date(startedAt).getTime());
}

export default function IncidentsPage() {
  const [incidents, setIncidents] = useState([]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getIncidents({ page: 1, limit: 100 }), getMonitors()])
      .then(([response, monitors]) => {
        const names = new Map(monitors.map((monitor) => [
          String(monitor._id ?? monitor.id),
          monitor.name,
        ]));
        setIncidents((response.incidents ?? []).map((incident) => ({
          ...incident,
          monitorName: names.get(String(incident.monitorId)) ?? "Monitor incident",
        })));
      })
      .catch(setError)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Spinner label="Loading incident history…" />;

  return (
    <div className="mx-auto max-w-4xl space-y-7">
      <div>
        <p className="text-sm font-semibold text-indigo-600">RELIABILITY</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-950">Incident timeline</h1>
        <p className="mt-2 text-sm text-slate-500">A chronological record of service disruptions and recovery.</p>
      </div>
      <ErrorBanner error={error} />
      {!incidents.length && !error ? (
        <div className="rounded-2xl border border-slate-200 bg-white py-16 text-center shadow-sm">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600"><CheckCircle2 size={25} /></span>
          <h2 className="mt-4 font-semibold text-slate-900">No incidents to report</h2>
          <p className="mt-1 text-sm text-slate-500">When a monitor has repeated failed checks, incidents appear here.</p>
        </div>
      ) : (
        <div className="relative space-y-4 before:absolute before:bottom-5 before:left-[19px] before:top-5 before:w-px before:bg-slate-200">
          {incidents.map((incident) => {
            const open = incident.state === "open";
            return (
              <article key={incident._id} className="relative ml-10 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <span className={`absolute -left-[51px] top-5 grid size-10 place-items-center rounded-full border-4 border-slate-50 ${open ? "bg-rose-100 text-rose-600" : "bg-emerald-100 text-emerald-600"}`}>
                  {open ? <Siren size={16} /> : <CheckCircle2 size={16} />}
                </span>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Link to={`/app/monitors/${incident.monitorId}`} className="font-semibold text-slate-900 hover:text-indigo-700">{incident.monitorName ?? "Monitor incident"}</Link>
                    <p className="mt-1 text-sm text-slate-500">{open ? "Incident is ongoing" : "Service recovered"}</p>
                  </div>
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase ${open ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}>
                    {open && <span className="size-1.5 animate-pulse rounded-full bg-rose-500" />}{incident.state}
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
                  <span>Started {new Date(incident.startedAt).toLocaleString()}</span>
                  {incident.resolvedAt && <span>Resolved {new Date(incident.resolvedAt).toLocaleString()}</span>}
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-700"><Clock3 size={14} />{open ? ongoingDuration(incident.startedAt) : formatDuration(incident.downtimeMs)}</span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
