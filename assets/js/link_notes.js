// Link notes: links listed in _data/link_notes.yml unfold an inline note
// (photo + a few words) below their paragraph instead of navigating.
// A link with several notes gets prev/next arrows; a note's photo opens
// full size in the same lightbox the paper figures use. Everything else
// is left alone: modifier-clicks and middle-clicks still open the URL,
// and the note carries an explicit outbound link.
//
// Each note link is followed by a small camera: outlined while the note is
// closed, filled while it is open. The camera sits outside the link so the
// open link's highlight covers only the underlined text.
(function () {
  "use strict";

  const dataEl = document.getElementById("link-notes-data");
  if (!dataEl) return;

  let entries;
  try {
    entries = JSON.parse(dataEl.textContent);
  } catch (e) {
    return;
  }
  if (!Array.isArray(entries) || !entries.length) return;

  const imgBase = dataEl.dataset.imgBase || "/assets/img/";
  const scope = document.querySelector(".about") || document.body;
  const open = { link: null, panel: null };
  const CAMERA_BODY =
    "M4 6.5h2.4l1.4-2h4.4l1.4 2H16a1.5 1.5 0 0 1 1.5 1.5v6.5A1.5 1.5 0 0 1 16 16H4" +
    "a1.5 1.5 0 0 1-1.5-1.5V8A1.5 1.5 0 0 1 4 6.5z";
  const CAMERA =
    '<svg viewBox="0 0 20 20" aria-hidden="true">' +
    '<path class="cam-body" d="' + CAMERA_BODY + '"/>' +
    '<circle class="cam-lens" cx="10" cy="11" r="2.6"/></svg>';


  function normalize(url) {
    return String(url || "")
      .trim()
      .replace(/\/+$/, "")
      .toLowerCase();
  }

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function chevron(dir) {
    const path = dir < 0 ? "M7.5 2.5L4 6l3.5 3.5" : "M4.5 2.5L8 6l-3.5 3.5";
    return (
      '<svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden="true">' +
      '<path d="' + path + '" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    );
  }

  // Accept both shapes: { url, notes: [...] } and the older flat { url, image, title, text }.
  function notesOf(entry) {
    if (Array.isArray(entry.notes) && entry.notes.length) return entry.notes.filter(Boolean);
    return [entry];
  }

  /* Lightbox: reuse home.js's dialog when it exists, else make a matching one. */

  let lightbox = null;
  function getLightbox() {
    if (lightbox) return lightbox;
    lightbox = document.querySelector("dialog.figure-lightbox");
    if (!lightbox) {
      lightbox = document.createElement("dialog");
      lightbox.className = "figure-lightbox";
      lightbox.innerHTML =
        '<button type="button" class="lightbox-close" aria-label="Close photo">' +
        '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">' +
        '<path d="M3 3l10 10M13 3L3 13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button>' +
        '<img alt=""><p class="lightbox-caption"></p>';
      document.body.appendChild(lightbox);
      lightbox.querySelector(".lightbox-close").addEventListener("click", () => lightbox.close());
      lightbox.addEventListener("click", (e) => {
        if (e.target === lightbox) lightbox.close();
      });
    }
    return lightbox;
  }

  function showLightbox(src, alt, caption) {
    const box = getLightbox();
    const img = box.querySelector("img");
    img.src = src;
    img.alt = alt || "";
    box.querySelector(".lightbox-caption").textContent = caption || "";
    box.showModal();
  }

  /* Panel ------------------------------------------------------------------ */

  function buildPanel(entry, link, id) {
    const notes = notesOf(entry);
    const panel = el("div", "link-note-panel");
    panel.id = id;
    panel.hidden = true;

    const figure = el("button", "link-note-figure");
    figure.type = "button";
    const img = el("img");
    img.loading = "lazy";
    figure.appendChild(img);
    panel.appendChild(figure);

    const body = el("div", "link-note-body");
    const title = el("span", "link-note-title");
    const text = el("span", "link-note-text");
    body.appendChild(title);
    body.appendChild(text);

    const actions = el("div", "link-note-actions");
    const visit = el("a", "link-note-visit", (entry.visit || "Visit") + " ↗");
    visit.href = link.href;
    if (link.target) visit.target = link.target;
    if (link.rel) visit.rel = link.rel;
    actions.appendChild(visit);

    // Third row: prev/next (when there are several notes), then Close.
    const footer = el("div", "link-note-footer");
    const close = el("button", "link-note-close");
    close.type = "button";
    close.setAttribute("aria-label", "Collapse note");
    close.innerHTML =
      '<svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden="true">' +
      '<path d="M2.5 7.5L6 4l3.5 3.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    close.addEventListener("click", () => {
      setOpen(link, panel, false);
      link.focus();
    });

    let idx = 0;
    let counter = null;
    if (notes.length > 1) {
      const nav = el("div", "link-note-nav");
      const prev = el("button", "link-note-arrow");
      prev.type = "button";
      prev.setAttribute("aria-label", "Previous note");
      prev.innerHTML = chevron(-1);
      counter = el("span", "link-note-counter");
      counter.setAttribute("aria-live", "polite");
      const next = el("button", "link-note-arrow");
      next.type = "button";
      next.setAttribute("aria-label", "Next note");
      next.innerHTML = chevron(1);
      prev.addEventListener("click", () => show((idx - 1 + notes.length) % notes.length));
      next.addEventListener("click", () => show((idx + 1) % notes.length));
      nav.appendChild(prev);
      nav.appendChild(counter);
      nav.appendChild(next);
      footer.appendChild(nav);
    }
    footer.appendChild(close);

    body.appendChild(actions);
    body.appendChild(footer);
    panel.appendChild(body);

    function show(i) {
      idx = i;
      const n = notes[idx];
      if (n.image) {
        img.src = imgBase + n.image;
        img.alt = n.alt || "";
        figure.hidden = false;
        figure.setAttribute("aria-label", "Enlarge photo: " + (n.alt || n.title || ""));
      } else {
        figure.hidden = true;
      }
      title.textContent = n.title || "";
      title.hidden = !n.title;
      text.textContent = (n.text || "").trim();
      text.hidden = !n.text;
      if (counter) counter.textContent = idx + 1 + " / " + notes.length;
    }

    figure.addEventListener("click", () => {
      const n = notes[idx];
      showLightbox(img.currentSrc || img.src, n.alt, n.text || n.title || "");
    });

    show(0);
    return panel;
  }

  function setOpen(link, panel, on) {
    if (on && open.panel && open.panel !== panel) setOpen(open.link, open.panel, false);
    panel.hidden = !on;
    link.setAttribute("aria-expanded", String(on));
    if (on) {
      open.link = link;
      open.panel = panel;
    } else if (open.panel === panel) {
      open.link = null;
      open.panel = null;
    }
  }

  function place(link, panel) {
    // News rows are a grid: keep the panel inside the text cell.
    // Elsewhere, drop it right after the paragraph (or list item) holding the link.
    const cell = link.closest(".news-text");
    if (cell) {
      cell.appendChild(panel);
      return;
    }
    const block = link.closest("p, li, blockquote, h1, h2, h3, h4, dd") || link;
    block.insertAdjacentElement("afterend", panel);
  }

  let seq = 0;
  const byUrl = new Map(entries.filter((n) => n && n.url).map((n) => [normalize(n.url), n]));

  scope.querySelectorAll("a[href]").forEach((link) => {
    const entry = byUrl.get(normalize(link.getAttribute("href"))) || byUrl.get(normalize(link.href));
    if (!entry || link.closest(".link-note-panel")) return;
    // Logo chips under the name and profile links stay plain links.
    if (link.closest(".affiliations, .identity-links")) return;

    const id = "link-note-" + ++seq;
    const panel = buildPanel(entry, link, id);
    link.classList.add("link-note");
    link.setAttribute("aria-expanded", "false");
    link.setAttribute("aria-controls", id);

    // The camera is a second click target for the mouse; the link itself
    // carries aria-expanded, so the camera stays out of the tab order and
    // the accessibility tree. CSS fills it from the link's aria-expanded.
    const mark = el("span", "link-note-mark");
    mark.setAttribute("aria-hidden", "true");
    mark.innerHTML = CAMERA;
    link.insertAdjacentElement("afterend", mark);
    mark.addEventListener("click", () => setOpen(link, panel, panel.hidden));

    place(link, panel);

    link.addEventListener("click", (e) => {
      // Let the browser handle "open in new tab" gestures.
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      setOpen(link, panel, panel.hidden);
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !open.panel) return;
    // Let an open lightbox take the Escape first.
    if (lightbox && lightbox.open) return;
    const link = open.link;
    setOpen(open.link, open.panel, false);
    link.focus();
  });
})();
