import { htmlToText, parseIcal, parseRss } from "@/ai/sourceText";

describe("htmlToText", () => {
  it("returns a string", () => {
    expect(typeof htmlToText("<p>Hi</p>")).toBe("string");
  });
  it("removes script content", () => {
    expect(htmlToText("<p>a</p><script>var secret=1;</script>").includes("secret")).toBe(false);
  });
  it("removes style content", () => {
    expect(htmlToText("<style>.x{color:red}</style><p>a</p>").includes("color")).toBe(false);
  });
  it("removes nav content", () => {
    expect(htmlToText("<nav>MenuLink</nav><p>a</p>").includes("MenuLink")).toBe(false);
  });
  it("removes footer content", () => {
    expect(htmlToText("<p>a</p><footer>FooterText</footer>").includes("FooterText")).toBe(false);
  });
  it("strips tags but keeps text", () => {
    const t = htmlToText("<p>Hello <b>world</b></p>");
    expect(t.includes("<") === false && t.includes("Hello") && t.includes("world")).toBe(true);
  });
  it("decodes entities", () => {
    const t = htmlToText("<p>A &amp; B &lt;C&gt; &quot;D&quot; it&#39;s</p>");
    expect(t.includes("A & B <C> \"D\" it's")).toBe(true);
  });
  it("decodes nbsp to a plain space", () => {
    expect(htmlToText("<p>a&nbsp;b</p>").includes("a b")).toBe(true);
  });
  it("collapses runs of spaces", () => {
    expect(htmlToText("<p>a     b</p>").includes("  ")).toBe(false);
  });
  it("puts headings on their own lines", () => {
    const lines = htmlToText("<h1>Title</h1><p>Body</p>").split("\n").map((l) => l.trim());
    expect(lines.includes("Title")).toBe(true);
  });
  it("puts list items on their own lines", () => {
    const lines = htmlToText("<ul><li>One</li><li>Two</li></ul>").split("\n").map((l) => l.trim());
    expect(lines.includes("One") && lines.includes("Two")).toBe(true);
  });
  it("caps output at 30000 characters", () => {
    expect(htmlToText("<p>" + "x".repeat(100000) + "</p>").length <= 30000).toBe(true);
  });
});

describe("parseRss", () => {
  const rss = `<rss version="2.0"><channel><item><title>Game night</title><link>https://ex.test/a</link>
<pubDate>Sat, 14 Nov 2026 15:00:00 GMT</pubDate><description>&lt;p&gt;Come &lt;b&gt;play&lt;/b&gt;&lt;/p&gt;</description></item>
<item><title>No date</title><link>https://ex.test/b</link></item></channel></rss>`;
  const atom = `<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Atom post</title>
<link href="https://ex.test/atom"/><updated>2026-11-14T15:00:00Z</updated><summary>Plain summary</summary></entry></feed>`;

  it("returns one entry per RSS item", () => {
    expect(parseRss(rss)).toHaveLength(2);
  });
  it("reads RSS title and link", () => {
    const [a] = parseRss(rss);
    expect(a.title === "Game night" && a.link === "https://ex.test/a").toBe(true);
  });
  it("converts RSS date to ISO", () => {
    expect(parseRss(rss)[0].date).toBe("2026-11-14T15:00:00.000Z");
  });
  it("uses null when the date is missing", () => {
    expect(parseRss(rss)[1].date).toBeNull();
  });
  it("strips tags from the description", () => {
    const d = parseRss(rss)[0].description;
    expect(d.includes("<") === false && d.includes("Come") && d.includes("play")).toBe(true);
  });
  it("reads Atom entries with link href", () => {
    const [e] = parseRss(atom);
    expect(e.title === "Atom post" && e.link === "https://ex.test/atom").toBe(true);
  });
  it("reads the Atom date as ISO", () => {
    expect(parseRss(atom)[0].date).toBe("2026-11-14T15:00:00.000Z");
  });
  it("returns an empty array for text without items", () => {
    expect(parseRss("<html></html>")).toEqual([]);
  });
});

describe("parseIcal", () => {
  const wrap = (body: string) =>
    `BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\n${body}\r\nEND:VEVENT\r\nEND:VCALENDAR`;

  it("returns one entry per VEVENT", () => {
    const two =
      wrap("SUMMARY:A\r\nDTSTART:20261114T150000Z") + "\r\n" + wrap("SUMMARY:B\r\nDTSTART:20261115T150000Z");
    expect(parseIcal(two)).toHaveLength(2);
  });
  it("reads summary, location and url", () => {
    const [e] = parseIcal(
      wrap("SUMMARY:Pickup\r\nDTSTART:20261114T150000Z\r\nLOCATION:Main Court\r\nURL:https://ex.test/e"),
    );
    expect(e.summary === "Pickup" && e.location === "Main Court" && e.url === "https://ex.test/e").toBe(true);
  });
  it("converts a UTC DTSTART directly", () => {
    expect(parseIcal(wrap("SUMMARY:A\r\nDTSTART:20261114T150000Z"))[0].start).toBe("2026-11-14T15:00:00.000Z");
  });
  it("converts a New York TZID DTSTART to UTC", () => {
    const e = parseIcal(wrap("SUMMARY:A\r\nDTSTART;TZID=America/New_York:20261114T100000"));
    expect(e[0].start).toBe("2026-11-14T15:00:00.000Z");
  });
  it("unfolds folded lines", () => {
    const e = parseIcal(wrap("SUMMARY:Long ti\r\n tle here\r\nDTSTART:20261114T150000Z"));
    expect(e[0].summary).toBe("Long title here");
  });
  it("returns an empty array when there is no VEVENT", () => {
    expect(parseIcal("BEGIN:VCALENDAR\r\nEND:VCALENDAR")).toEqual([]);
  });
});
