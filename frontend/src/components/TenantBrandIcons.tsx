"use client";

import { useEffect } from "react";

const SLUG_JAMILLY = "jamilly-tassinari";

export function TenantBrandIcons({ slug }: { slug?: string | null }) {
  useEffect(() => {
    const ehJamilly = slug === SLUG_JAMILLY;
    const iconHref = ehJamilly ? "/icons/jt/favicon.ico" : "/favicon.ico";
    const appleHref = ehJamilly ? "/icons/jt/apple-touch-icon.png" : "/apple-touch-icon.png";
    const manifestHref = ehJamilly ? "/manifest-jt.webmanifest" : "/manifest.webmanifest";

    const atualizarLink = (rel: string, href: string) => {
      let link = document.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
      if (!link) {
        link = document.createElement("link");
        link.rel = rel;
        document.head.appendChild(link);
      }
      link.href = href;
    };

    atualizarLink("icon", iconHref);
    atualizarLink("shortcut icon", iconHref);
    atualizarLink("apple-touch-icon", appleHref);
    atualizarLink("manifest", manifestHref);
  }, [slug]);

  return null;
}
