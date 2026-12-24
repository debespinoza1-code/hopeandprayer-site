// ----------------------------
// Utility: Escape HTML
// ----------------------------
function escapeHtml(text) {
  return String(text || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

// ----------------------------
// Utility: Convert body text to paragraphs
// - Blank line => new paragraph
// - Single line break => <br>
// ----------------------------
function textToParagraphs(text) {
  const safe = escapeHtml(text || "");

  const blocks = safe
    .split(/\n\s*\n/g)
    .map(b => b.trim())
    .filter(Boolean);

  return blocks
    .map(b => `<p>${b.replace(/\n/g, "<br>")}</p>`)
    .join("");
}

// ----------------------------
// Load Daily Readings
// ----------------------------
async function loadReadings() {
  const dateEl = document.getElementById("readingsDate");
  const container = document.getElementById("readingsContainer");
  const actions = document.getElementById("readingsActions");

  try {
    const res = await fetch("/.netlify/functions/readings", { cache: "no-store" });
    if (!res.ok) throw new Error("Readings request failed: " + res.status);

    const data = await res.json();
    const seoTitleParts = [];
    if (data.scripture) seoTitleParts.push(data.scripture);
    if (data.theme) seoTitleParts.push(data.theme);
    const seoTitle = seoTitleParts.length
      ? `${seoTitleParts.join(" — ")} | Hope & Prayer`
      : `${data.title || "Catholic Reflection"} | Hope & Prayer`;
    const seoDescription = data.theme
      ? `A Catholic reflection for anyone struggling with faith, seeking God, returning to the Church, or wrestling with ${data.theme}.`
      : `A Catholic reflection for anyone seeking God, struggling with faith, or finding their way back to the Church.`;

    if (dateEl) dateEl.innerText = data.dateLabel || "Today";
    if (container) container.innerHTML = "";
    if (actions) actions.innerHTML = "";

    (data.items || []).forEach(item => {
      const div = document.createElement("div");
      div.className = "reading";
      div.innerHTML = `
        <div class="kind">${escapeHtml(item.kind || "")}</div>
        <div class="ref">${escapeHtml(item.reference || "")}</div>
        <div class="excerpt">${escapeHtml(item.excerpt || "")}</div>
      `;
      if (container) container.appendChild(div);
    });

    const usccb = data.source || "https://bible.usccb.org/daily-bible-reading";
    if (actions) actions.innerHTML = `<a class="button" href="${escapeHtml(usccb)}" target="_blank" rel="noreferrer">Open full readings on USCCB</a>`;
  } catch (err) {
    console.error(err);
    if (dateEl) dateEl.innerText = "Today";
    if (container) container.innerHTML = `<p>Readings are temporarily unavailable.</p>`;
    if (actions) actions.innerHTML =
      `<a class="button" href="https://bible.usccb.org/daily-bible-reading" target="_blank" rel="noreferrer">Open full readings on USCCB</a>`;
  }
}

// ----------------------------
// Load Reflection (with paragraphs + spacing)
// ----------------------------
async function loadReflection() {
  const box = document.getElementById("reflectionContainer");
  if (!box) return;
  const hasStaticReflection = Boolean(box.querySelector("#searchable-reflection"));
  if (hasStaticReflection) return;

  try {
    const path = window.location.pathname;
    let reflectionFile = "/content/today.json";

    if (path.startsWith("/reflections/")) {
      const slug = path.split("/reflections/")[1].replace(/\/$/, "");
      if (slug) reflectionFile = `/content/reflections/${slug}.json`;
    }

    const res = await fetch(reflectionFile, { cache: "no-store" });
    if (!res.ok) throw new Error("Reflection request failed: " + res.status);

    const data = await res.json();
    if (path.startsWith("/reflections/")) {
      const reflectionUrl = hasStaticReflection
        ? document.querySelector('link[rel="canonical"]').href
        : new URL(path, "https://hopeandprayer.org").href;

      let metaDescription = document.querySelector('meta[name="description"]');
      if (!metaDescription) {
        metaDescription = document.createElement("meta");
        metaDescription.setAttribute("name", "description");
        document.head.appendChild(metaDescription);
      }

      const bodySummary = String(data.body || "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 150);

      const seoDescription = data.theme
        ? `Catholic reflection on ${data.scripture ? data.scripture + ": " : ""}${data.theme}.`
        : bodySummary
          ? `${bodySummary}${bodySummary.length >= 150 ? "…" : ""}`
          : "Catholic reflections on Scripture, prayer, faith, and finding your way back to God.";

      metaDescription.setAttribute("content", seoDescription);
      let canonical = document.querySelector('link[rel="canonical"]');
      if (!canonical) {
        canonical = document.createElement("link");
        canonical.setAttribute("rel", "canonical");
        document.head.appendChild(canonical);
      }
      if (!hasStaticReflection) canonical.setAttribute("href", reflectionUrl);

      if (data.title && data.date) {
        const articleSchema = {
          "@context": "https://schema.org",
          "@type": "Article",
          "headline": data.title,
          "description": seoDescription,
          "articleSection": data.theme || "Catholic Reflection",
          "datePublished": data.date,
          "mainEntityOfPage": reflectionUrl,
          "publisher": {
            "@type": "Organization",
            "name": "Hope & Prayer"
          }
        };
        const schemaScript = document.createElement("script");
        schemaScript.type = "application/ld+json";
        schemaScript.textContent = JSON.stringify(articleSchema);
        document.head.appendChild(schemaScript);
      }

      if (data.title) document.title = `${data.title} | Hope & Prayer`;
    }
    if (hasStaticReflection) return;
    if (window.location.pathname.startsWith("/reflections/")) {
      const reflectionHeading = box.previousElementSibling;
      if (reflectionHeading && reflectionHeading.tagName === "H2") {
        let reflectionDate = "";
        if (data.date) {
          const [year, month, day] = data.date.split("-");
          const localDate = new Date(Number(year), Number(month) - 1, Number(day));
          reflectionDate = localDate.toLocaleDateString("en-US", {
            month: "long", day: "numeric", year: "numeric"
          });
        }
        reflectionHeading.textContent =
          `${reflectionDate}${reflectionDate ? " — " : ""}${data.title || "Reflection"}`;
      }
    }

    const opening = data.opening ? `<p><em>${escapeHtml(data.opening)}</em></p>` : "";
    const body = textToParagraphs(data.body || "");
    const prayer = data.prayer ? `<p><strong>Prayer:</strong> ${escapeHtml(data.prayer)}</p>` : "";
    box.innerHTML = opening + body + prayer;
  } catch (err) {
    console.error(err);
    if (hasStaticReflection) return;
    box.innerHTML = `<p>No reflection yet.</p><p style="font-size:.8rem;">${escapeHtml(String(err))}</p>`;
  }
}

// ----------------------------
// Load Reflection Library, grouped by month
// Existing reflection URLs are kept unchanged.
// ----------------------------
async function loadReflectionLibrary() {
  const section = document.getElementById("reflectionLibrary");
  if (!section || section.dataset.staticLibrary === "true") return;

  try {
    const res = await fetch("/content/reflections/index.json", { cache: "no-store" });
    if (!res.ok) throw new Error("Library request failed: " + res.status);

    const reflections = await res.json();
    if (!Array.isArray(reflections)) throw new Error("Reflection index must be an array");

    section.innerHTML = `
      <h2>Catholic Reflection Library</h2>
      <p class="library-intro">
        Catholic reflections on Scripture, prayer, faith, and everyday life.
        These reflections are written for anyone seeking God, struggling with faith,
        returning to the Catholic Church, or simply looking for hope.
        Browse the reflections by month below.
      </p>
    `;

    const groups = new Map();
    reflections.forEach(item => {
      if (!item || typeof item.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(item.date)) return;
      const monthKey = item.date.slice(0, 7);
      if (!groups.has(monthKey)) groups.set(monthKey, []);
      groups.get(monthKey).push(item);
    });

    const sortedMonths = [...groups.keys()].sort().reverse();
    sortedMonths.forEach((monthKey, index) => {
      const [year, month] = monthKey.split("-").map(Number);
      const monthName = new Date(year, month - 1, 1).toLocaleDateString("en-US", {
        month: "long", year: "numeric"
      });
      const items = groups.get(monthKey).sort((a, b) => b.date.localeCompare(a.date));

      const details = document.createElement("details");
      details.className = "reflection-month";
      if (index === 0) details.open = true;

      const summary = document.createElement("summary");
      summary.textContent = `${monthName} (${items.length} ${items.length === 1 ? "reflection" : "reflections"})`;
      details.appendChild(summary);

      const list = document.createElement("ul");
      list.className = "reflection-month-list";
      items.forEach(item => {
        if (typeof item.url !== "string" || !item.url.trim()) return;
        const li = document.createElement("li");
        const link = document.createElement("a");
        link.href = item.url.endsWith("/") ? item.url : item.url + "/";
        link.textContent = `${item.date} — ${item.title || "Reflection"}`;
        li.appendChild(link);
        list.appendChild(li);
      });
      details.appendChild(list);
      section.appendChild(details);
    });
  } catch (err) {
    console.error(err);
  }
}

// ----------------------------
// Run on page load
// ----------------------------
document.addEventListener("DOMContentLoaded", () => {
  const isArchivedReflection = window.location.pathname.startsWith("/reflections/");

  if (!isArchivedReflection) {
    loadReadings();
  } else {
    const readingsSection = document.getElementById("readingsDate")?.parentElement;
    if (readingsSection) readingsSection.style.display = "none";
  }

  loadReflection();
  loadReflectionLibrary();
});
