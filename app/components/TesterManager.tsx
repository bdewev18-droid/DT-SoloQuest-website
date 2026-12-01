"use client";
import { FormEvent, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { useLanguage } from "./LanguageProvider";

type Tester = {
  id: string;
  email: string;
  display_name: string | null;
  user_id: string | null;
  status: "active" | "disabled";
  added_at: string;
  last_login_at: string | null;
};

type PendingApplicant = {
  id: string;
  email: string;
  display_name: string | null;
  status: string;
  created_at?: string | null;
  experience?: string | null;
  motivation?: string | null;
};

export function TesterManager() {
  const { t, locale } = useLanguage();
  const tm = t.testerManager;
  const dateLocale = locale === "fr" ? "fr-FR" : "en-GB";

  const [testers, setTesters] = useState<Tester[]>([]);
  const [pending, setPending] = useState<PendingApplicant[]>([]);
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const [{ data, error }, { data: profilesData }, { data: appsData }] =
      await Promise.all([
        supabase
          .from("site_testers")
          .select("id,email,display_name,user_id,status,added_at,last_login_at")
          .order("added_at", { ascending: false }),
        supabase
          .from("tester_profiles")
          .select("id,email,display_name,status,created_at")
          .eq("status", "pending")
          .order("created_at", { ascending: false }),
        supabase
          .from("tester_applications")
          .select("user_id,experience,motivation"),
      ]);
    if (error) setNotice(error.message);
    else setTesters((data || []) as Tester[]);

    const appByUser = new Map<string, { experience?: string | null; motivation?: string | null }>();
    for (const app of (appsData || []) as Array<{ user_id: string; experience?: string | null; motivation?: string | null }>) {
      appByUser.set(app.user_id, app);
    }
    const mergedPending = ((profilesData || []) as PendingApplicant[]).map((p) => ({
      ...p,
      experience: appByUser.get(p.id)?.experience ?? null,
      motivation: appByUser.get(p.id)?.motivation ?? null,
    }));
    setPending(mergedPending);
  };

  useEffect(() => {
    void load();
  }, []);

  const approveApplicant = async (applicant: PendingApplicant) => {
    setBusy(true);
    setNotice("");
    const normalized = applicant.email.trim().toLowerCase();
    const { error: e1 } = await supabase
      .from("site_testers")
      .upsert(
        {
          email: normalized,
          display_name: applicant.display_name,
          user_id: applicant.id,
          status: "active",
          added_by: "bdewev18@gmail.com",
        },
        { onConflict: "email" }
      );
    const { error: e2 } = await supabase
      .from("tester_profiles")
      .update({ status: "approved" })
      .eq("id", applicant.id);
    if (e1 || e2) {
      setNotice((e1 || e2)!.message);
      setBusy(false);
      return;
    }
    const emailRes = await supabase.functions
      .invoke("send-beta-email", {
        body: {
          action: "application_approved",
          email: normalized,
          displayName: applicant.display_name || normalized,
        },
      })
      .catch((err) => ({ data: null, error: err }));
    setBusy(false);
    if (emailRes.error || emailRes.data?.ok === false) {
      setNotice(
        `${normalized} validé, mais erreur d'envoi d'e-mail : ${
          emailRes.data?.error || emailRes.error?.message || "inconnue"
        }`
      );
    } else {
      setNotice(`${normalized} validé et e-mail envoyé.`);
    }
    await load();
  };

  const addTester = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const normalized = email.trim().toLowerCase();
    if (!/^[^\s@]+@gmail\.com$/.test(normalized)) {
      setNotice(tm.invalidGmail);
      return;
    }
    setBusy(true);
    setNotice("");
    const { error } = await supabase
      .from("site_testers")
      .upsert({ email: normalized, status: "active", added_by: "bdewev18@gmail.com" }, { onConflict: "email" });
    if (!error) {
      await supabase
        .from("tester_profiles")
        .update({ status: "approved" })
        .eq("email", normalized);
      await supabase.functions
        .invoke("send-beta-email", {
          body: {
            action: "application_approved",
            email: normalized,
            displayName: normalized,
          },
        })
        .catch(() => {});
    }
    setBusy(false);
    if (error) setNotice(error.message);
    else {
      setEmail("");
      setNotice(tm.addedNotice);
      await load();
    }
  };

  const removeTester = async (id: string) => {
    setBusy(true);
    const { error } = await supabase.from("site_testers").delete().eq("id", id);
    setBusy(false);
    if (error) setNotice(error.message);
    else {
      setNotice(tm.removedNotice);
      await load();
    }
  };

  return (
    <div className="panel testerManager">
      <div className="testerManagerHead">
        <div>
          <span className="statusBadge">{tm.badge}</span>
          <h2>{tm.title}</h2>
          <p>{tm.copy}</p>
        </div>
        <form onSubmit={addTester}>
          <label>
            {tm.emailLabel}
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tester@gmail.com"
              required
            />
          </label>
          <button className="button fire" disabled={busy}>
            {busy ? t.common.saving : tm.addTester}
          </button>
        </form>
      </div>
      {notice && <p className="formNotice">{notice}</p>}
      {pending.length > 0 && (
        <div className="testerList" style={{ marginBottom: 20 }}>
          <h3>Candidatures en attente ({pending.length})</h3>
          {pending.map((applicant) => (
            <article key={applicant.id}>
              <div>
                <strong>{applicant.display_name || applicant.email}</strong>
                <small>{applicant.email}</small>
                {applicant.experience && <small>Expérience : {applicant.experience}</small>}
                {applicant.motivation && <small>Note : {applicant.motivation}</small>}
              </div>
              <div>
                <button
                  type="button"
                  className="button fire"
                  onClick={() => approveApplicant(applicant)}
                  disabled={busy}
                >
                  Valider &amp; envoyer e-mail
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
      <div className="testerList">
        {testers.length === 0 ? (
          <p>{tm.emptyList}</p>
        ) : (
          testers.map((tester) => (
            <article key={tester.id}>
              <div>
                <strong>{tester.display_name || tester.email}</strong>
                {tester.display_name && <small>{tester.email}</small>}
                <span className={`testerConnection ${tester.user_id ? "linked" : "waiting"}`}>
                  {tester.user_id ? tm.linked : tm.waiting}
                </span>
              </div>
              <div>
                <small>
                  {tester.last_login_at
                    ? `${tm.lastLogin} ${new Date(tester.last_login_at).toLocaleDateString(dateLocale)}`
                    : tm.neverLoggedIn}
                </small>
                <button type="button" onClick={() => removeTester(tester.id)} disabled={busy}>
                  {tm.remove}
                </button>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
