const fs = require("fs");
const path = require("path");

const reflectionsDir = path.join("content", "reflections");
const todayPath = path.join("content", "today.json");
const indexPath = path.join(reflectionsDir, "index.json");
const sitemapPath = "sitemap.xml";

const files = fs
  .readdirSync(reflectionsDir)
  .filter((file) => file.endsWith(".json") && file !== "index.json")
  .sort()
  .reverse();

if (!files.length) {
  console.log("No reflection files found.");
  process.exit(0);
}

const reflections = files.map((file) => {
  const fullPath = path.join(reflectionsDir, file);
  const data = JSON.parse(fs.readFileSync(fullPath, "utf8"));

  const slug = file.replace(/\.json$/, "");

  return {
    ...data,
    slug,
    url: `/reflections/${encodeURIComponent(slug)}/`
  };
});

reflections.sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")) || b.slug.localeCompare(a.slug));
const newest = reflections[0];

fs.writeFileSync(
  todayPath,
  JSON.stringify(
   {
  title: newest.title || "",
  date: newest.date || "",
  scripture: newest.scripture || "",
  theme: newest.theme || "",
  opening: newest.opening || "",
  prayer: newest.prayer || "",
  body: newest.body || ""
},
    null,
    2
  ) + "\n"
);

fs.writeFileSync(
  indexPath,
  JSON.stringify(reflections, null, 2) + "\n"
);

// Netlify serves generated index.html pages at directory URLs ending in a slash.
const reflectionCanonical = (slug) =>
  `https://hopeandprayer.org/reflections/${encodeURIComponent(slug)}/`;
const sitemapUrls = reflections
  .map((item) => {
    const lastmod = item.date
      ? `\n    <lastmod>${item.date}</lastmod>`
      : "";

    return `  <url>
    <loc>${reflectionCanonical(item.slug)}</loc>${lastmod}
  </url>`;
  })
  .join("\n");

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://hopeandprayer.org/</loc>
  </url>
${sitemapUrls}
</urlset>
`;

fs.writeFileSync(sitemapPath, sitemap);

console.log(`Updated site using ${files.length} reflection(s).`);

// Generate search-engine-friendly pages from the unmodified reflection records.
// Netlify uses --build so the homepage is rendered at deploy time, not committed.
const htmlTemplate = fs.readFileSync("index.html", "utf8");
const escapeHtml = (value) => String(value || "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const plain = (value) => String(value || "").replace(/\s+/g, " ").trim();
const displayDate = (date) => /^\d{4}-\d{2}-\d{2}$/.test(date || "")
  ? new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" }).format(new Date(date))
  : "";
const monthName = (key) => new Intl.DateTimeFormat("en-US", {
  month: "long", year: "numeric", timeZone: "UTC"
}).format(new Date(key + "-01"));
const limit = (text, length) => text.length <= length ? text : text.slice(0, length - 1).replace(/\s+\S*$/, "") + "…";
const replaceRequired = (html, pattern, replacement) => {
  if (!pattern.test(html)) throw new Error("Missing template slot: " + pattern);
  return html.replace(pattern, () => replacement);
};

function articleMetadata(item) {
  const title = plain(item.title) || "Catholic Reflection";
  // Use a short citation from the supplied text; don't invent a passage for older reflections.
  const references = plain(item.scripture).split(/Additional Scripture|Reflection inspired/i)[0];
  const gospels = references.match(/\b(?:Matthew|Mark|Luke|John|Mt|Mk|Lk|Jn)\.?\s+\d+:\d+[a-z]?(?:\s*[–-]\s*\d+(?::\d+)?[a-z]?)?/gi);
  const context = gospels ? gospels.at(-1) : displayDate(item.date);
  const seoTitle = `${title} | Catholic Reflection${context ? (gospels ? " on " : " · ") + context : ""} | Hope & Prayer`;
  const summary = plain(item.theme) || plain(item.opening) || plain(item.body);
  const description = limit(`${title} — Catholic reflection${gospels ? " on " + context : " · " + displayDate(item.date)}. ${summary || ""}`, 160);
  return { title, seoTitle, description, url: reflectionCanonical(item.slug) };
}

const bySlug = new Map(reflections.map(item => [item.slug, item]));
const topics = [
  ["Finding God in anxiety and uncertainty", ["2026-10-04-relentless-anxiety","2026-10-11-we-can-trust-god-while-trembling","2026-12-03-god-please-take-over","2026-10-17-when-words-fail-us","2026-12-16-today-i-dont-know"]],
  ["Rediscovering your Catholic faith", ["2026-11-05-rejoice-with-me","2026-10-22-how-do-i-meet-god","2026-10-10-why-would-god-love-me","2026-10-12-in-christ-there-is-freedom"]],
  ["Catholic feast days and traditions", ["2026-12-12-our-lady","2026-11-22-quas-primas","2026-11-09-the-church-before-the-cathedral","2026-11-02-for-all-souls","2026-12-13-gaudete"]]
];
const archiveLink = (item, showDate = false) => `<li><a href="${escapeHtml(item.url)}">${showDate ? escapeHtml(displayDate(item.date)) + " — " : ""}${escapeHtml(plain(item.title) || "Reflection")}</a></li>`;
const topicHtml = topics.map(([heading, slugs]) => {
  const items = slugs.map(slug => bySlug.get(slug)).filter(Boolean);
  return items.length ? `<details class="reflection-month"><summary>${escapeHtml(heading)}</summary><ul class="reflection-month-list">${items.map(i => archiveLink(i)).join("")}</ul></details>` : "";
}).join("");
const groups = new Map();
for (const item of reflections) {
  const month = /^\d{4}-\d{2}-\d{2}$/.test(item.date || "") ? item.date.slice(0, 7) : "undated";
  if (!groups.has(month)) groups.set(month, []);
  groups.get(month).push(item);
}
const library = `<section id="reflectionLibrary" data-static-library="true">
  <h2>Catholic Reflection Library</h2>
  <p class="library-intro">Catholic reflections on Scripture, prayer, faith, and everyday life. Browse by topic or month.</p>
  <h3>Explore reflections by topic</h3>${topicHtml}
  <h3>Browse by month</h3>
  ${[...groups.entries()].map(([month, items], index) =>
    `<details class="reflection-month"${index === 0 ? " open" : ""}><summary>${month === "undated" ? "Other reflections" : monthName(month)} (${items.length} ${items.length === 1 ? "reflection" : "reflections"})</summary><ul class="reflection-month-list">${items.map(item => archiveLink(item, true)).join("")}</ul></details>`).join("\n")}
</section>`;

function reflectionContent(item) {
  const paragraphs = String(item.body || "").trim().split(/\n\s*\n/)
    .filter(Boolean).map(p => `<p>${escapeHtml(p).replace(/\r?\n/g, "<br>")}</p>`).join("\n");
  return [
    '<article id="searchable-reflection">',
    item.opening ? `<p><em>${escapeHtml(item.opening)}</em></p>` : "",
    paragraphs,
    item.prayer ? `<p><strong>Prayer:</strong> ${escapeHtml(item.prayer)}</p>` : "",
    item.scripture ? `<p class="scripture-references"><strong>Scripture:</strong> ${escapeHtml(item.scripture).replace(/\r?\n/g, "<br>")}</p>` : "",
    "</article>"
  ].filter(Boolean).join("\n");
}
function commonHtml(item) {
  let html = replaceRequired(htmlTemplate, /<section id="reflectionLibrary">[\s\S]*?<\/section>/, library);
  html = replaceRequired(html, /(<div\s+id="reflectionContainer"\s*>)[^<]*<\/div>/,
    `<div id="reflectionContainer">${reflectionContent(item)}</div>`);
  return html.replace(/app\.js\?v=[^"]+/, "app.js?v=20261224-1");
}

for (const item of reflections) {
  const { title, seoTitle, description, url } = articleMetadata(item);
  const date = displayDate(item.date);
  const outputDir = path.join("reflections", item.slug);
  fs.mkdirSync(outputDir, { recursive: true });
  let html = commonHtml(item);
  html = replaceRequired(html, /<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(seoTitle)}</title>`);
  html = replaceRequired(html, /<meta name="description"[^>]*>/, `<meta name="description" content="${escapeHtml(description)}">`);
  html = replaceRequired(html, /<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${escapeHtml(url)}">`);
  html = replaceRequired(html, /<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${escapeHtml(seoTitle)}">`);
  html = replaceRequired(html, /<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${escapeHtml(description)}">`);
  html = replaceRequired(html, /<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${escapeHtml(url)}">`);
  html = replaceRequired(html, /<meta property="og:type"[^>]*>/, '<meta property="og:type" content="article">');
  html = replaceRequired(html, /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
    '<script type="application/ld+json">' + JSON.stringify({
      "@context": "https://schema.org", "@type": "Article",
      headline: title, description, datePublished: item.date, mainEntityOfPage: url,
      publisher: { "@type": "Organization", name: "Hope & Prayer" }
    }).replace(/</g, "\\u003c") + '</script>');
  // Archive pages contain one primary heading (the actual reflection title), and no unrelated daily reading.
  html = replaceRequired(html, /<h1>Hope &amp; Prayer<\/h1>/, '<div class="site-brand"><a href="/">Hope &amp; Prayer</a></div>');
  html = replaceRequired(html, /<section>\s*<h2 id="readingsDate">[\s\S]*?<\/section>/, "");
  html = replaceRequired(html, /<h2>Today’s Reflection<\/h2>/,
    `<h1 class="reflection-heading">${escapeHtml(title)}</h1>${date ? `<p class="reflection-date"><time datetime="${escapeHtml(item.date)}">${escapeHtml(date)}</time></p>` : ""}`);
  fs.writeFileSync(path.join(outputDir, "index.html"), html);
}
if (process.argv.includes("--build")) {
  const date = displayDate(newest.date);
  const html = replaceRequired(commonHtml(newest), /<h2>Today’s Reflection<\/h2>/,
    `<h2>Latest Reflection${date ? " — " + escapeHtml(date) : ""}</h2><h3><a href="${escapeHtml(newest.url)}">${escapeHtml(plain(newest.title) || "Reflection")}</a></h3>`);
  fs.writeFileSync("index.html", html);
}
console.log("Generated reflection HTML pages.");
