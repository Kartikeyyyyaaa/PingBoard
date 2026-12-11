import { Activity, CheckCircle2, Clock3, Globe2, ShieldAlert, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { getPublicStatus } from "../../api/reports";
import Spinner from "../../components/Spinner";

export default function PublicStatusPage() {
  const { slug } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getPublicStatus(slug)
      .then((result) => { if (active) setData(result); })
      .catch((requestError) => { if (active) setError(requestError); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [slug]);

  if (loading) return <main className="grid min-h-screen place-items-center bg-slate-50"><Spinner label="Loading public status…" /></main>;
  if (error) {
    return (
      <main className="grid min-h-screen place-items-center bg-slate-50 px-4">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-slate-100 text-slate-500"><XCircle size={25} /></span>
          <h1 className="mt-4 text-xl font-semibold text-slate-900">Status page unavailable</h1>
          <p className="mt-2 text-sm text-slate-500">This page does not exist or is not currently enabled.</p>
        </div>
      </main>
    );
  }

  const hasDown = data.monitors.some((monitor) => monitor.status === "down");
  return (
    <main className="min-h-screen bg-slate-50 pb-16">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-5 py-5">
          <span className="grid size-10 place-items-center rounded-xl bg-indigo-600 text-white"><Activity size={20} /></span>
          <div><p className="font-bold text-slate-900">PingBoard Status</p><p className="text-xs text-slate-500">/{data.slug}</p></div>
        </div>
      </header>
      <div className="mx-auto max-w-4xl space-y-6 px-5 py-8">
        <section className={`flex items-center gap-4 rounded-2xl border p-6 ${hasDown ? "border-rose-200 bg-rose-50" : "border-emerald-200 bg-emerald-50"}`}>
          <span className={`grid size-12 place-items-center rounded-xl ${hasDown ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-700"}`}>
            {hasDown ? <ShieldAlert size={23} /> : <CheckCircle2 size={23} />}
          </span>
          <div>
            <h1 className={`text-xl font-semibold ${hasDown ? "text-rose-900" : "text-emerald-900"}`}>{hasDown ? "Some systems are experiencing issues" : "All systems operational"}</h1>
            <p className={`mt-1 text-sm ${hasDown ? "text-rose-700" : "text-emerald-700"}`}>Published monitor status. Uptime percentages are not available in the public API yet.</p>
          </div>
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-semibold text-slate-900">Services</h2></div>
          {data.monitors.length ? (
            <div className="divide-y divide-slate-100">
              {data.monitors.map((monitor) => (
                <div key={monitor.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                  <div className="flex items-center gap-3">
                    <span className={`grid size-9 place-items-center rounded-lg ${monitor.status === "up" ? "bg-emerald-50 text-emerald-600" : monitor.status === "down" ? "bg-rose-50 text-rose-600" : "bg-slate-100 text-slate-500"}`}><Globe2 size={17} /></span>
                    <div><p className="font-medium text-slate-900">{monitor.name}</p><p className="mt-0.5 text-xs text-slate-500">{monitor.lastCheckedAt ? `Checked ${new Date(monitor.lastCheckedAt).toLocaleString()}` : "Awaiting first check"}</p></div>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-sm text-slate-400">Uptime —</span>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${monitor.status === "up" ? "bg-emerald-50 text-emerald-700" : monitor.status === "down" ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-600"}`}>{monitor.status}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : <p className="px-5 py-10 text-center text-sm text-slate-500">No services have been published yet.</p>}
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-slate-900">Recent incidents</h2>
          {data.incidents.length ? (
            <div className="mt-4 space-y-3">
              {data.incidents.map((incident) => (
                <article key={incident.id} className="flex gap-3 rounded-xl border border-slate-100 p-4">
                  {incident.state === "open" ? <XCircle className="mt-0.5 text-rose-600" size={18} /> : <CheckCircle2 className="mt-0.5 text-emerald-600" size={18} />}
                  <div className="min-w-0">
                    <p className="text-sm font-medium capitalize text-slate-800">{incident.state} incident</p>
                    <p className="mt-1 text-xs text-slate-500">Started {new Date(incident.startedAt).toLocaleString()}{incident.resolvedAt ? ` · Resolved ${new Date(incident.resolvedAt).toLocaleString()}` : ""}</p>
                    {incident.downtimeMs != null && <p className="mt-1 flex items-center gap-1 text-xs text-slate-500"><Clock3 size={12} />Downtime {Math.round(incident.downtimeMs / 60_000)} min</p>}
                  </div>
                </article>
              ))}
            </div>
          ) : <p className="mt-3 text-sm text-slate-500">No recent incidents.</p>}
        </section>
        <footer className="text-center text-xs text-slate-400">Status updates are sampled periodically and may be delayed.</footer>
      </div>
    </main>
  );
}
