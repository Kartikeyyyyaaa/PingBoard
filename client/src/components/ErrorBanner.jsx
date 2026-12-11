export default function ErrorBanner({ error, className = "" }) {
  if (!error) return null;
  const message = error.response?.data?.error?.message
    ?? error.response?.data?.message
    ?? error.message
    ?? String(error);
  const details = error.response?.data?.error?.details;
  return (
    <div role="alert" className={`rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 ${className}`}>
      <p>{message}</p>
      {Array.isArray(details) && details.map((detail) => (
        <p key={`${detail.path}-${detail.message}`} className="mt-1 text-rose-700">
          {detail.path ? `${detail.path}: ` : ""}{detail.message}
        </p>
      ))}
    </div>
  );
}
