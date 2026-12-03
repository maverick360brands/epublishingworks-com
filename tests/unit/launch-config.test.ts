import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { gaLoader } from "@/lib/analytics";
import { formRecipients } from "@/lib/forms";

const envOf = (vars: Record<string, string | undefined>) => vars as unknown as NodeJS.ProcessEnv;
const team = { CONTACT_TO_EMAIL: "team@example.com", CONTACT_BCC_EMAIL: "copy@example.com" };

describe("form email recipients", () => {
  it("a live request (production, on the site's domain) goes to the team with the BCC copied", () => {
    for (const host of ["epublishingworks.com", "www.epublishingworks.com", "EPUBLISHINGWORKS.COM:443"]) {
      expect(formRecipients(undefined, { host, env: envOf({ ...team, VERCEL_ENV: "production" }) })).toEqual({ to: ["team@example.com"], bcc: ["copy@example.com"] });
    }
  });

  it("previews, staging, local builds and the private vercel.app address send to the BCC alone", () => {
    const cases: [string | null, string | undefined][] = [
      ["epublishingworks-com-git-staging-maverick360.vercel.app", "preview"],
      ["epublishingworks.com", "preview"],
      ["epublishingworks-com.vercel.app", "production"],
      ["epublishingworks.com.evil.test", "production"],
      [null, "production"],
      ["localhost:3100", undefined],
    ];
    for (const [host, VERCEL_ENV] of cases) {
      expect(formRecipients(undefined, { host, env: envOf({ ...team, VERCEL_ENV }) }), `${host} ${VERCEL_ENV}`).toEqual({ to: ["copy@example.com"], bcc: [] });
    }
  });

  it("never falls back to the team off the live site, even with no BCC set", () => {
    for (const bcc of [undefined, "", " , "]) {
      for (const [host, VERCEL_ENV] of [["preview.vercel.app", "preview"], ["epublishingworks-com.vercel.app", "production"], ["localhost", undefined]]) {
        const env = envOf({ CONTACT_TO_EMAIL: "team@example.com", CONTACT_BCC_EMAIL: bcc, VERCEL_ENV });
        expect(formRecipients(undefined, { host, env })).toEqual({ to: [], bcc: [] });
      }
    }
  });

  it("an explicit address (the spam inbox) gets its copy alone, and an empty one means nobody", () => {
    const env = envOf({ ...team, VERCEL_ENV: "production" });
    expect(formRecipients("spam@example.com", { host: "epublishingworks.com", env })).toEqual({ to: ["spam@example.com"], bcc: [] });
    expect(formRecipients("", { host: "epublishingworks.com", env })).toEqual({ to: [], bcc: [] });
  });

  it("comma-separated lists split; a live site with no team address falls back to the BCC", () => {
    const host = "epublishingworks.com";
    expect(formRecipients(undefined, { host, env: envOf({ CONTACT_TO_EMAIL: "a@x.com, b@x.com", VERCEL_ENV: "production" }) })).toEqual({ to: ["a@x.com", "b@x.com"], bcc: [] });
    expect(formRecipients(undefined, { host, env: envOf({ CONTACT_BCC_EMAIL: "copy@example.com", VERCEL_ENV: "production" }) })).toEqual({ to: ["copy@example.com"], bcc: [] });
    expect(formRecipients(undefined, { host, env: envOf({ VERCEL_ENV: "production" }) })).toEqual({ to: [], bcc: [] });
  });
});

describe("Google tag", () => {
  const run = (hostname: string) => {
    const appended: { src: string }[] = [];
    const window: Record<string, unknown> = {};
    const document = { createElement: () => ({ src: "" }), head: { appendChild: (el: { src: string }) => appended.push(el) } };
    runInNewContext(gaLoader("GT-K4VMCWDN"), { window, document, location: { hostname } });
    return { appended, dataLayer: window.dataLayer as unknown[] | undefined };
  };

  it("loads on the site's domain and its www", () => {
    for (const host of ["epublishingworks.com", "www.epublishingworks.com"]) {
      const { appended, dataLayer } = run(host);
      expect(appended.map((s) => s.src)).toEqual(["https://www.googletagmanager.com/gtag/js?id=GT-K4VMCWDN"]);
      expect(dataLayer).toHaveLength(2);
    }
  });

  it("stays off the private vercel.app address and anything else", () => {
    for (const host of ["epublishingworks-com.vercel.app", "localhost", "epublishingworks.com.evil.test", "xepublishingworks.com"]) {
      const { appended, dataLayer } = run(host);
      expect(appended).toEqual([]);
      expect(dataLayer).toBeUndefined();
    }
  });

  it("can't be broken out of by an odd ID", () => {
    expect(gaLoader('G-1");alert(1);//')).not.toContain("alert(1)\"");
    expect(gaLoader('G-1");alert(1);//')).toContain("id=G-1alert1");
  });
});
