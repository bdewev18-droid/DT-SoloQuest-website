"use client";
import { FormEvent, useState } from "react";
import { SiteHeader } from "../components/SiteHeader";
import { useAuth } from "../components/AuthProvider";
import { withBase } from "../components/base-path";
import { supabase } from "../lib/supabase";
import { useLanguage } from "../components/LanguageProvider";

export default function Page() {
  const { session, profile, refreshProfile } = useAuth();
  const { t } = useLanguage();
  const rg = t.register;
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const login = async () => {
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${location.origin}${withBase("/inscription")}` },
    });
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

    if (!p && !a) {
      await refreshProfile();
      setMessage(rg.applicationSaved);
    } else if (emailSent) {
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
              {profile?.status === "approved" ? rg.approvedBadge : rg.applicationBadge}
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
