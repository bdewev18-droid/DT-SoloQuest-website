"use client";

import { HardLink as Link } from "../components/HardLink";
import { SiteHeader } from "../components/SiteHeader";
import { useLanguage } from "../components/LanguageProvider";
import { useAuth } from "../components/AuthProvider";

const PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=com.bdewev18.dicethronesolo";
const PLAY_TESTING_OPTIN_URL =
  "https://play.google.com/apps/testing/com.bdewev18.dicethronesolo";
const CONTACT_EMAIL = "bdewev18@gmail.com";

export default function PlayPage() {
  const { t } = useLanguage();
  const { isAdmin, isTester, profile, loading } = useAuth();
  const pl = t.play;
  const hasAccess = isAdmin || isTester || profile?.status === "approved";

  return (
    <main className="subPage">
      <SiteHeader />

      <section className="subHero shell">
        <p className="eyebrow">
          <span />
          {pl.eyebrow}
        </p>
        <h1>{pl.title}</h1>
        <p className="lead">{pl.lead}</p>
      </section>

      <section className="shell playSplitContainer">
        <article className="panel playOptionCard playOptionAndroid" style={{ maxWidth: 760, margin: "0 auto" }}>
          <div className="playCardHead">
            <span className="playCardBadge android">
              {hasAccess ? pl.unlockedBadge : pl.closedBetaBadge}
            </span>
            <h2>{hasAccess ? pl.unlockedTitle : pl.closedBetaTitle}</h2>
            <p className="playCardDesc">
              {hasAccess ? pl.unlockedDesc : pl.closedBetaDesc}
            </p>
          </div>

          {!loading && hasAccess ? (
            <div className="playCardActions">
              <a
                className="button fire"
                href={PLAY_STORE_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                {pl.playStoreCta}
              </a>
              <a
                className="button wire"
                href={PLAY_TESTING_OPTIN_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                {pl.testingOptInCta}
              </a>
            </div>
          ) : (
            <div className="playCardActions">
              <Link className="button fire" href="/inscription">
                {pl.communityCta}
              </Link>
              <small className="playCardNote">{pl.lockedLinkHint}</small>
            </div>
          )}

          <ol className="steps" style={{ marginTop: 18 }}>
            {pl.closedBetaSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>

          <div className="autoUpdateBox" style={{ marginTop: 18 }}>
            <strong className="autoUpdateTitle">{pl.contactHelp}</strong>
            <p>
              <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
            </p>
          </div>
        </article>

        {!hasAccess && (
          <section className="panel playTesterCallout recruitmentZone">
            <div>
              <p className="eyebrow">
                <span />
                {pl.communityEyebrow}
              </p>
              <h3>{pl.communityTitle}</h3>
              <p>{pl.communityCopy}</p>
            </div>
            <Link className="button light" href="/inscription">
              {pl.communityCta}
            </Link>
          </section>
        )}
      </section>
    </main>
  );
}
