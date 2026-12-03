"use client";

import React, { useEffect } from "react";
import { getStoredSettings, applySettingsToDOM } from "@/lib/settings";

export default function SettingsProvider() {
  useEffect(() => {
    const apply = () => {
      const s = getStoredSettings();
      applySettingsToDOM(s);
    };

    apply();

    // Hydrate live operator settings from MariaDB for all storefront visitors
    fetch("/api/settings", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.settings) {
          localStorage.setItem("az_admin_app_settings", JSON.stringify(data.settings));
          applySettingsToDOM(data.settings);
          window.dispatchEvent(new Event("app_settings_updated"));
        }
      })
      .catch(() => {});

    window.addEventListener("app_settings_updated", apply);
    return () => window.removeEventListener("app_settings_updated", apply);
  }, []);

  return null;
}

