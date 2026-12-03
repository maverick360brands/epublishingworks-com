import { PRODUCTION_HOSTS } from "@/lib/hosts";

// The Google tag, loaded only where the page is served from the site's own domain (PRODUCTION_HOSTS:
// epublishingworks.com and www), so the private *.vercel.app production address and anything else
// never count as visits.
export function gaLoader(id: string, hosts: readonly string[] = PRODUCTION_HOSTS): string {
  const safeId = id.replace(/[^A-Za-z0-9-]/g, "");
  return [
    `if(${JSON.stringify(hosts)}.indexOf(location.hostname)>-1){`,
    `var s=document.createElement("script");s.async=true;s.src="https://www.googletagmanager.com/gtag/js?id=${safeId}";document.head.appendChild(s);`,
    `window.dataLayer=window.dataLayer||[];window.gtag=window.gtag||function(){window.dataLayer.push(arguments)};`,
    `window.gtag("js",new Date());window.gtag("config","${safeId}");`,
    `}`,
  ].join("");
}
