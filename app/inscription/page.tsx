"use client";
import { FormEvent, useState } from "react";
import { HardLink as Link } from "../components/HardLink";
import { SiteHeader } from "../components/SiteHeader";
import { useAuth } from "../components/AuthProvider";
import { withBase } from "../components/base-path";
import { supabase } from "../lib/supabase";
import { useLanguage } from "../components/LanguageProvider";

export default function Page() {
  const { session, profile, isTester, isAdmin, refreshProfile } = useAuth();
  const { t } = useLanguage();
  const rg = t.register;
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const login = async () => {
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${location.origin}${withBase("/inscription")}`,
        queryParams: { prompt: "select_account" },
      },
    });
  };

  const switchAccount = async () => {
    await supabase.auth.signOut();
    await login();
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!session) return;
    setBusy(true);
    setMessage("");
    const f = new FormData(e.currentTarget);
    const display_name = String(f.get("display_name") || "").trim();
    const experience = String(f.get("experience") || "");
    const motivation = String(f.get("motivation") || "").trim();
    const normalizedEmail = (session.user.email || "").trim().toLowerCase();

    const { data: rpcOk, error: rpcErr } = await supabase.rpc("register_beta_tester", {
      p_display_name: display_name,
      p_experience: experience,
      p_motivation: motivation,
    });

    let dbOk = Boolean(rpcOk && !rpcErr);

    if (!dbOk) {
      const [{ error: p }, { error: a }] = await Promise.all([
        supabase
          .from("tester_profiles")
          .upsert(
            { id: session.user.id, email: normalizedEmail, display_name, status: "pending" },
            { onConflict: "id" }
          ),
        supabase
          .from("tester_applications")
          .upsert(
            { user_id: session.user.id, experience, motivation },
            { onConflict: "user_id" }
          ),
      ]);
      dbOk = !p && !a;
    }

    const emailRes = await supabase.functions
      .invoke("send-beta-email", {
        body: {
          action: "application_received",
          email: normalizedEmail,
          displayName: display_name,
          experience,
          motivation,
        },
      })
      .catch((err) => ({ data: null, error: err }));

    const emailSent = Boolean(!emailRes.error && emailRes.data?.ok !== false);

    await refreshProfile();

    if (dbOk || emailSent) {
      setMessage(rg.applicationSaved);
    } else {
      setMessage(rg.dbNotInitialized);
    }
    setBusy(false);
  };

  return (
    <main className="subPage">
      <SiteHeader />
      <section className="subHero shell">
        <p className="eyebrow">
          <span />
          {rg.eyebrow}
        </p>
        <h1>{rg.title}</h1>
        <p className="lead">{rg.lead}</p>
      </section>
      <section className="contentGrid shell">
        {!session ? (
          <article className="panel">
            <h2>{rg.firstStepTitle}</h2>
            <p>{rg.firstStepCopy}</p>
            <button className="button fire" onClick={login}>
              {rg.continueGoogle}
            </button>
          </article>
        ) : (
          <form className="panel form" onSubmit={submit}>
            <span className="statusBadge">
              {profile?.status === "approved" || isTester ? rg.approvedBadge : rg.applicationBadge}
            </span>
            <label>
              {rg.nicknameLabel}
              <input
                name="display_name"
                required
                defaultValue={profile?.display_name || session.user.user_metadata?.full_name || ""}
              />
            </label>
            <label>
              {rg.emailLabel}
              <input value={session.user.email || ""} readOnly />
              <button
                type="button"
                onClick={switchAccount}
                style={{
                  justifySelf: "start",
                  background: "transparent",
                  border: 0,
                  padding: "4px 0 0",
                  color: "#ffb06d",
                  textDecoration: "underline",
                  fontSize: 11,
                  cursor: "pointer",
                }}
              >
                {rg.switchAccountBtn}
              </button>
            </label>
            <label>
              {rg.experienceLabel}
              <select name="experience" required defaultValue="">
                <option value="" disabled>
                  {rg.experiencePlaceholder}
                </option>
                {rg.experienceOptions.map((opt) => (
                  <option key={opt}>{opt}</option>
                ))}
              </select>
            </label>
            <label>
              {rg.motivationLabel}
              <textarea name="motivation" placeholder={rg.motivationPlaceholder} />
            </label>
            <button className="button fire" disabled={busy}>
              {busy ? rg.savingButton : rg.saveButton}
            </button>
            {message && <p className="formNotice">{message}</p>}
            {(isTester || isAdmin) && (
              <Link className="button light" href="/espace-testeur">
                {rg.openTesterSpaceCta}
              </Link>
            )}
          </form>
        )}
        <aside className="panel">
          <h2>{rg.nextTitle}</h2>
          <p>{rg.nextCopy}</p>
        </aside>
      </section>
    </main>
  );
}
