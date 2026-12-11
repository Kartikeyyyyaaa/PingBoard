import { Activity, ArrowRight, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import Button from "../../components/Button";
import ErrorBanner from "../../components/ErrorBanner";
import { useAuth } from "../../app/AuthContext";

export default function AuthPage({ mode }) {
  const isRegister = mode === "register";
  const { user, login, register } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [values, setValues] = useState({ email: "", password: "", confirmPassword: "" });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [fieldError, setFieldError] = useState("");

  if (user) return <Navigate to="/app/dashboard" replace />;

  const submit = async (event) => {
    event.preventDefault();
    setError(null);
    setFieldError("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
      setFieldError("Enter a valid email address.");
      return;
    }
    if (values.password.length < 8) {
      setFieldError("Password must be at least 8 characters.");
      return;
    }
    if (new TextEncoder().encode(values.password).length > 72) {
      setFieldError("Password must not exceed 72 bytes.");
      return;
    }
    if (isRegister && values.password !== values.confirmPassword) {
      setFieldError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const credentials = { email: values.email.trim(), password: values.password };
      if (isRegister) await register(credentials);
      else await login(credentials);
      navigate(location.state?.from?.pathname ?? "/app/dashboard", { replace: true });
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="grid min-h-screen bg-white lg:grid-cols-[1fr_0.9fr]">
      <section className="relative hidden overflow-hidden bg-slate-950 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -left-36 -top-32 size-[34rem] rounded-full bg-indigo-600/30 blur-3xl" />
        <div className="absolute -bottom-48 -right-32 size-[36rem] rounded-full bg-cyan-500/20 blur-3xl" />
        <Link to="/" className="relative flex items-center gap-3 text-xl font-bold">
          <span className="grid size-11 place-items-center rounded-xl bg-indigo-500"><Activity /></span>
          PingBoard
        </Link>
        <div className="relative max-w-xl">
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-indigo-200">
            <ShieldCheck size={14} /> Reliability, without the noise
          </p>
          <h1 className="text-5xl font-semibold leading-tight tracking-tight">Know when your services need you.</h1>
          <p className="mt-6 max-w-lg text-lg leading-8 text-slate-300">Monitor uptime, spot incidents early, and give your users a clear view of service health.</p>
        </div>
        <p className="relative text-sm text-slate-500">Simple, trustworthy uptime monitoring.</p>
      </section>

      <section className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <Link to="/" className="mb-10 flex items-center gap-2 text-lg font-bold text-slate-900 lg:hidden">
            <span className="grid size-9 place-items-center rounded-xl bg-indigo-600 text-white"><Activity size={18} /></span>
            PingBoard
          </Link>
          <div className="mb-8">
            <p className="mb-2 text-sm font-semibold text-indigo-600">{isRegister ? "GET STARTED" : "WELCOME BACK"}</p>
            <h2 className="text-3xl font-semibold tracking-tight text-slate-950">{isRegister ? "Create your account" : "Sign in to PingBoard"}</h2>
            <p className="mt-2 text-sm text-slate-500">{isRegister ? "Start monitoring your services in minutes." : "Your monitors are waiting for you."}</p>
          </div>
          <ErrorBanner error={error} className="mb-4" />
          {fieldError && <p role="alert" className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">{fieldError}</p>}
          <form onSubmit={submit} className="space-y-5">
            <label className="block text-sm font-medium text-slate-700">
              Email address
              <input
                type="email"
                autoComplete="email"
                required
                value={values.email}
                onChange={(event) => setValues({ ...values, email: event.target.value })}
                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                placeholder="you@company.com"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Password
              <span className="relative mt-2 block">
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete={isRegister ? "new-password" : "current-password"}
                  required
                  minLength={isRegister ? 8 : undefined}
                  value={values.password}
                  onChange={(event) => setValues({ ...values, password: event.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 pr-12 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                  placeholder={isRegister ? "At least 8 characters" : "Your password"}
                />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute inset-y-0 right-0 px-4 text-slate-400 hover:text-slate-700" aria-label={showPassword ? "Hide password" : "Show password"}>
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </span>
            </label>
            {isRegister && (
              <label className="block text-sm font-medium text-slate-700">
                Confirm password
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  value={values.confirmPassword}
                  onChange={(event) => setValues({ ...values, confirmPassword: event.target.value })}
                  className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                  placeholder="Re-enter your password"
                />
              </label>
            )}
            <Button type="submit" disabled={loading} className="w-full py-3">
              {loading ? "Please wait…" : isRegister ? "Create account" : "Sign in"}
              {!loading && <ArrowRight size={17} />}
            </Button>
          </form>
          <p className="mt-7 text-center text-sm text-slate-500">
            {isRegister ? "Already have an account?" : "New to PingBoard?"}{" "}
            <Link to={isRegister ? "/login" : "/register"} className="font-semibold text-indigo-600 hover:text-indigo-700">
              {isRegister ? "Sign in" : "Create an account"}
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
