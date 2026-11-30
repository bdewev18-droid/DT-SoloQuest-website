"use client";

import { useLanguage } from "./LanguageProvider";

export const SITE_VERSION = "1.6.0";

export function SiteFooter() {
  const { t } = useLanguage();
  return (
    <footer className="siteFooter">
      <span>{t.footer.hubTitle}</span>
      <div className="siteFooterLinks">
        <a
          href="https://bdewev18-droid.github.io/Dice-throne-Solo/privacy.html"
          target="_blank"
          rel="noopener noreferrer"
        >
          {t.footer.privacy}
        </a>
        <span aria-hidden="true">·</span>
        <a
          href="https://bdewev18-droid.github.io/Dice-throne-Solo/delete-account.html"
          target="_blank"
          rel="noopener noreferrer"
        >
          {t.footer.deleteAccount}
        </a>
      </div>
      <span>
        {t.footer.versionPrefix}
        {SITE_VERSION}
      </span>
    </footer>
  );
}
