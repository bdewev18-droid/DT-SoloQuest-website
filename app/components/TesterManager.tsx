"use client";
import { FormEvent, useEffect, useState } from "react";
import { ADMIN_EMAIL, supabase } from "../lib/supabase";
import { useLanguage } from "./LanguageProvider";

type Tester = {
  id: string;
  email: string;
  display_name: string | null;
  user_id: string | null;
  status: "active" | "disabled";
  added_by: string;
  added_at: string;
  last_login_at: string | null;
};

type TesterProfileRow = {
  id: string;
  email: string;
  display_name: string | null;
  status: string;
  created_at?: string | null;
};

type EnrichedApplicant = {
  id: string;
  email: string;
  display_name: string | null;
  status: string;
  created_at?: string | null;
  experience?: string | null;
  motivation?: string | null;
};

export function TesterManager({ onCountsChange }: { onCountsChange?: (total: number, pendingPlay: number) => void }) {
  const { t, locale } = useLanguage();
  const tm = t.testerManager;
  const dateLocale = locale === "fr" ? "fr-FR" : "en-GB";

  const [testers, setTesters] = useState<Tester[]>([]);
  const [profilesByEmail, setProfilesByEmail] = useState<Record<string, EnrichedApplicant>>({});
  const [pendingPlay, setPendingPlay] = useState<EnrichedApplicant[]>([]);
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const [{ data, error }, { data: profilesData }, { data: appsData }] = await Promise.all([
      supabase
        .from("site_testers")
        .select("id,email,display_name,user_id,status,added_by,added_at,last_login_at")
        .order("added_at", { ascending: false }),
      supabase
        .from("tester_profiles")
        .select("id,email,display_name,status,created_at")
        .order("created_at", { ascending: false }),
      supabase.from("tester_applications").select("user_id,experience,motivation"),
    ]);

    const testerList = (data || []) as Tester[];
    if (error) setNotice(error.message);
    else setTesters(testerList);

    const appByUser = new Map<string, { experience?: string | null; motivation?: string | null }>();
    for (const app of (appsData || []) as Array<{
      user_id: string;
      experience?: string | null;
      motivation?: string | null;
    }>) {
      appByUser.set(app.user_id, app);
    }

    const byEmail: Record<string, EnrichedApplicant> = {};
    const pendingList: EnrichedApplicant[] = [];

    for (const p of (profilesData || []) as TesterProfileRow[]) {
      const cleanEmail = p.email.trim().toLowerCase();
      const enriched: EnrichedApplicant = {
        ...p,
        email: cleanEmail,
        experience: appByUser.get(p.id)?.experience ?? null,
        motivation: appByUser.get(p.id)?.motivation ?? null,
      };
      byEmail[cleanEmail] = enriched;
      if (p.status === "pending") {
        pendingList.push(enriched);
      }
    }

    setProfilesByEmail(byEmail);
    setPendingPlay(pendingList);
    onCountsChange?.(testerList.length, pendingList.length);
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sendPlayStoreInvite = async (targetEmail: string, displayName: string | null, userId?: string | null) => {
    setBusy(true);
    setNotice("");
    const normalized = targetEmail.trim().toLowerCase();

    const { error: e1 } = await supabase
      .from("site_testers")
      .upsert(
        {
          email: normalized,
          display_name: displayName,
          ...(userId ? { user_id: userId } : {}),
          status: "active",
          added_by: ADMIN_EMAIL,
        },
        { onConflict: "email" }
      );

    const profileQuery = userId
      ? supabase.from("tester_profiles").update({ status: "approved" }).eq("id", userId)
      : supabase.from("tester_profiles").update({ status: "approved" }).eq("email", normalized);
    const { error: e2 } = await profileQuery;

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
          displayName: displayName || normalized,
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
      setNotice(`${normalized} : invitation Google Play Store envoyée par e-mail.`);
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
      .upsert({ email: normalized, status: "active", added_by: ADMIN_EMAIL }, { onConflict: "email" });
    if (!error) {
      await supabase.from("tester_profiles").update({ status: "approved" }).eq("email", normalized);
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

  const removeTester = async (tester: Tester) => {
    setBusy(true);
    const cleanEmail = tester.email.trim().toLowerCase();
    const prof = profilesByEmail[cleanEmail];
    const targetUid = tester.user_id || prof?.id;

    const { error } = await supabase.from("site_testers").delete().eq("id", tester.id);
    await supabase.from("tester_profiles").delete().eq("email", cleanEmail);
    if (targetUid) {
      await supabase.from("tester_profiles").delete().eq("id", targetUid);
      await supabase.from("tester_applications").delete().eq("user_id", targetUid);
    }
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

      {pendingPlay.length > 0 && (
        <div className="testerList" style={{ marginBottom: 24 }}>
          <h3>
            {tm.pendingPlayTitle} ({pendingPlay.length})
          </h3>
          {pendingPlay.map((applicant) => (
            <article key={applicant.id}>
              <div>
                <strong>{applicant.display_name || applicant.email}</strong>
                <small>{applicant.email}</small>
                <span className="testerConnection linked">{tm.bugAccessActive}</span>
                {applicant.experience && <small>Expérience : {applicant.experience}</small>}
                {applicant.motivation && <small>Note : {applicant.motivation}</small>}
              </div>
              <div>
                <button
                  type="button"
                  className="button fire"
                  onClick={() => sendPlayStoreInvite(applicant.email, applicant.display_name, applicant.id)}
                  disabled={busy}
                >
                  {tm.sendPlayStoreBtn}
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
          testers.map((tester) => {
            const cleanEmail = tester.email.trim().toLowerCase();
            const prof = profilesByEmail[cleanEmail];
            const isPlaySent =
              prof?.status === "approved" || tester.added_by === ADMIN_EMAIL;

            return (
              <article key={tester.id}>
                <div>
                  <strong>{tester.display_name || tester.email}</strong>
                  {tester.display_name && <small>{tester.email}</small>}
                  <span className="testerConnection linked">{tm.bugAccessActive}</span>
                  <span className={`testerConnection ${isPlaySent ? "linked" : "waiting"}`}>
                    {isPlaySent ? tm.playStoreSent : tm.playStorePending}
                  </span>
                  {prof?.experience && <small>Expérience : {prof.experience}</small>}
                  {prof?.motivation && <small>Note : {prof.motivation}</small>}
                </div>
                <div style={{ display: "grid", gap: 8, justifyItems: "end" }}>
                  <small>
                    {tester.last_login_at
                      ? `${tm.lastLogin} ${new Date(tester.last_login_at).toLocaleDateString(dateLocale)}`
                      : tm.neverLoggedIn}
                  </small>
                  {!isPlaySent && (
                    <button
                      type="button"
                      className="button fire"
                      style={{ padding: "8px 12px", fontSize: 10 }}
                      onClick={() =>
                        sendPlayStoreInvite(tester.email, tester.display_name, tester.user_id || prof?.id)
                      }
                      disabled={busy}
                    >
                      {tm.sendPlayStoreBtn}
                    </button>
                  )}
                  <button type="button" onClick={() => removeTester(tester)} disabled={busy}>
                    {tm.remove}
                  </button>
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
