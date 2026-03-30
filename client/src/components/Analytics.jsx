import { useEffect } from "react";

export default function Analytics() {
  useEffect(() => {
    const plausibleDomain = import.meta.env.VITE_PLAUSIBLE_DOMAIN;
    if (!plausibleDomain) return;

    if (document.querySelector("script[data-analytics='plausible']")) return;

    const script = document.createElement("script");
    script.defer = true;
    script.setAttribute("data-domain", plausibleDomain);
    script.setAttribute("data-analytics", "plausible");
    script.src = "https://plausible.io/js/script.js";
    document.head.appendChild(script);
  }, []);

  return null;
}