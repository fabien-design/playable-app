import { nyToUtc } from "@/domain/time";

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

function decode(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&([a-z]+);/gi, (m, n: string) => ENTITIES[n.toLowerCase()] ?? m);
}

export function htmlToText(html: string): string {
  let s = html.replace(/<!--[\s\S]*?-->/g, "");
  s = s.replace(/<(script|style|nav|footer)\b[\s\S]*?<\/\1\s*>/gi, " ");
  s = s.replace(/<\/?(h[1-6]|li|p|div|br|tr|ul|ol|section|article|header)\b[^>]*>/gi, "\n");
  s = s.replace(/<[^>]*>/g, " ");
  s = decode(s).replace(/ /g, " ");
  s = s
    .split("\n")
    .map((l) => l.replace(/[ \t\r\f\v]+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
  return s.slice(0, 30000);
}

export type FeedEntry = { title: string; link: string; date: string | null; description: string };

function tag(block: string, name: string): string {
  const m = new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`, "i").exec(block);
  if (!m) return "";
  return m[1].replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, "$1").trim();
}

function isoOrNull(s: string): string | null {
  if (!s) return null;
  const t = Date.parse(s);
  return isNaN(t) ? null : new Date(t).toISOString();
}

export function parseRss(xml: string): FeedEntry[] {
  const out: FeedEntry[] = [];
  const re = /<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) {
    const b = m[2];
    let link = tag(b, "link");
    if (!link) {
      const h = /<link\b[^>]*href=["']([^"']+)["']/i.exec(b);
      link = h ? decode(h[1]) : "";
    }
    const date = isoOrNull(tag(b, "pubDate") || tag(b, "updated") || tag(b, "published") || tag(b, "dc:date"));
    const rawDesc = tag(b, "description") || tag(b, "summary") || tag(b, "content");
    out.push({
      title: decode(tag(b, "title")).trim(),
      link,
      date,
      description: htmlToText(decode(rawDesc)),
    });
  }
  return out;
}

export type IcalEvent = { summary: string; start: string; location: string; url: string };

function icalDate(value: string): string | null {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(value.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const h = Number(m[4] ?? 0);
  const mi = Number(m[5] ?? 0);
  if (m[7]) return new Date(Date.UTC(y, mo - 1, d, h, mi)).toISOString();
  return nyToUtc(y, mo, d, h, mi).toISOString();
}

export function parseIcal(text: string): IcalEvent[] {
  const lines = text.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
  const out: IcalEvent[] = [];
  let cur: IcalEvent | null = null;
  const unesc = (v: string) => v.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1").trim();
  for (const line of lines) {
    if (/^BEGIN:VEVENT/i.test(line)) {
      cur = { summary: "", start: "", location: "", url: "" };
    } else if (/^END:VEVENT/i.test(line)) {
      if (cur) out.push(cur);
      cur = null;
    } else if (cur) {
      const i = line.indexOf(":");
      if (i < 0) continue;
      const name = line.slice(0, i).split(";")[0].toUpperCase();
      const val = line.slice(i + 1);
      if (name === "SUMMARY") cur.summary = unesc(val);
      else if (name === "LOCATION") cur.location = unesc(val);
      else if (name === "URL") cur.url = val.trim();
      else if (name === "DTSTART") cur.start = icalDate(val) ?? "";
    }
  }
  return out;
}
