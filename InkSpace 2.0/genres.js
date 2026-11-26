(() => {
  const BOOKS_KEY = "my-reading-list-books-v1";
  const SETTINGS_KEY = "my-reading-list-settings-v1";
  const GENRES_KEY = "my-reading-list-genres-v1";
  const STATUS_LABELS = { want: "Want to Read", reading: "Reading", finished: "Finished" };
  const DEFAULT_GENRES = [
    { name: "Fiction", emoji: "📖", color: "#527b5a" },
    { name: "Non-Fiction", emoji: "🪴", color: "#78864d" },
    { name: "Fantasy", emoji: "🪄", color: "#426b50" },
    { name: "Science Fiction", emoji: "🚀", color: "#4c806e" },
    { name: "Mystery & Thriller", emoji: "🔎", color: "#5d7051" },
    { name: "Romance", emoji: "💌", color: "#9b7950" },
    { name: "Historical", emoji: "🏛️", color: "#737749" },
    { name: "Biography & Memoir", emoji: "🖋️", color: "#4f7565" },
    { name: "Self-Help", emoji: "🌱", color: "#6f8b56" },
    { name: "Science", emoji: "🔬", color: "#4e806f" },
    { name: "Poetry", emoji: "🌾", color: "#8b814e" },
    { name: "Young Adult", emoji: "✨", color: "#68845a" },
    { name: "Other", emoji: "📚", color: "#6f806b" }
  ];
  const FALLBACK_COLORS = ["#527b5a", "#78864d", "#426b50", "#4c806e", "#5d7051", "#9b7950", "#737749", "#4f7565"];
  const bookSpreads = [
    ["#315742", "#88a77f"], ["#6d5c35", "#b7a663"], ["#345d53", "#83a0a0"],
    ["#624d36", "#c18c5d"], ["#3f604a", "#9a9b70"], ["#4a6657", "#86a98d"]
  ];
  const grid = document.getElementById("genre-grid");
  const overview = document.getElementById("genre-overview");
  const detail = document.getElementById("genre-detail");
  const dialog = document.getElementById("genre-dialog");
  const form = document.getElementById("genre-form");
  let books = readArray(BOOKS_KEY);
  let customGenres = readArray(GENRES_KEY);
  let settings = readSettings();
  let selectedGenre = "";
  let activeStatus = "all";
  let activeSort = "title";

  function readArray(key) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(value) ? value : [];
    } catch { return []; }
  }
  function readSettings() {
    try {
      const value = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
      return value && typeof value === "object" ? value : {};
    } catch { return {}; }
  }
  function writeGenres() { localStorage.setItem(GENRES_KEY, JSON.stringify(customGenres)); }
  function cleanColor(value) { return /^#[0-9a-f]{6}$/i.test(value || "") ? value : "#65866a"; }
  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  }
  function normalize(value) { return String(value || "").trim().toLocaleLowerCase(); }
  function catalog() {
    const entries = DEFAULT_GENRES.map((genre, index) => ({ ...genre, kind: "default", createdAt: 0, color: cleanColor(genre.color || FALLBACK_COLORS[index % FALLBACK_COLORS.length]) }));
    customGenres.forEach((genre, index) => {
      if (!genre || typeof genre.name !== "string" || !genre.name.trim()) return;
      if (entries.some(entry => normalize(entry.name) === normalize(genre.name))) return;
      entries.push({
        id: String(genre.id || `custom-${index}`), name: genre.name.trim(), emoji: String(genre.emoji || "📚"),
        color: cleanColor(genre.color), kind: "custom", createdAt: Number(genre.createdAt) || 0
      });
    });
    books.forEach(book => {
      if (!book || typeof book.genre !== "string" || !book.genre.trim()) return;
      const name = book.genre.trim();
      if (!entries.some(entry => normalize(entry.name) === normalize(name))) {
        entries.push({ name, emoji: "📚", color: FALLBACK_COLORS[entries.length % FALLBACK_COLORS.length], kind: "legacy", createdAt: 0 });
      }
    });
    return entries;
  }
  function booksFor(genreName) {
    const key = normalize(genreName);
    return books.filter(book => normalize(book.genre || "Other") === key);
  }
  function genreRecency(genre) {
    const dates = booksFor(genre.name).map(book => Date.parse(book.createdAt || "") || 0);
    return Math.max(Number(genre.createdAt) || 0, ...dates, 0);
  }
  function bookCounts(list) {
    return list.reduce((counts, book) => {
      if (Object.hasOwn(STATUS_LABELS, book.status)) counts[book.status]++;
      return counts;
    }, { want: 0, reading: 0, finished: 0 });
  }
  function updateTheme() {
    const theme = settings.theme === "dark" ? "dark" : "light";
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = theme === "dark" ? "#0F1A14" : "#F5F3EA";
    document.getElementById("theme-toggle").setAttribute("aria-label", `Switch to ${theme === "dark" ? "light" : "dark"} mode`);
  }
  function updateHighlights(genres) {
    const populated = genres.map(genre => ({ genre, count: booksFor(genre.name).length })).filter(item => item.count);
    populated.sort((a, b) => b.count - a.count || a.genre.name.localeCompare(b.genre.name));
    const favorite = populated[0];
    document.getElementById("favorite-genre").textContent = favorite ? `${favorite.genre.name}, with ${favorite.count} ${favorite.count === 1 ? "book" : "books"}` : "Add a book to find your favorite";
    const ratings = genres.map(genre => {
      const rated = booksFor(genre.name).filter(book => book.status === "finished" && Number(book.rating) >= 1 && Number(book.rating) <= 5);
      return { genre, count: rated.length, average: rated.length ? rated.reduce((sum, book) => sum + Number(book.rating), 0) / rated.length : 0 };
    }).filter(item => item.count).sort((a, b) => b.average - a.average || b.count - a.count || a.genre.name.localeCompare(b.genre.name));
    const highest = ratings[0];
    document.getElementById("rated-genre").textContent = highest ? `${highest.genre.name}, averaging ${highest.average.toFixed(1)} stars` : "Your next favorite is waiting";
  }
  function renderOverview() {
    const genres = catalog();
    updateHighlights(genres);
    const query = normalize(document.getElementById("genre-search").value);
    const sort = document.getElementById("genre-sort").value;
    document.getElementById("genre-total").textContent = `${genres.length} ${genres.length === 1 ? "genre" : "genres"} in your collection`;
    if (!books.length) {
      grid.innerHTML = '<div class="genres-empty"><div><div class="genres-empty-icon" aria-hidden="true">▤</div><h2>Your genres are waiting.</h2><p>Add a book to start filling your shelves.</p><a class="primary-button" href="index.html">Go to My Shelf</a></div></div>';
      return;
    }
    let visible = genres.filter(genre => genre.name.toLocaleLowerCase().includes(query));
    if (sort === "books") visible.sort((a, b) => booksFor(b.name).length - booksFor(a.name).length || a.name.localeCompare(b.name));
    else if (sort === "recent") visible.sort((a, b) => genreRecency(b) - genreRecency(a) || a.name.localeCompare(b.name));
    else visible.sort((a, b) => a.name.localeCompare(b.name));
    if (!visible.length) {
      grid.innerHTML = '<div class="genre-no-results">No genres match that search.</div>';
      return;
    }
    grid.innerHTML = visible.map((genre, index) => {
      const group = booksFor(genre.name);
      const counts = bookCounts(group);
      const breakdown = group.length
        ? `${counts.reading} Reading, ${counts.finished} Finished, ${counts.want} Want to Read`
        : "No books yet";
      const spines = group.slice(0, 3).map((book, spineIndex) => {
        const colorSet = bookSpreads[(String(book.title || "").length + spineIndex) % bookSpreads.length];
        return `<span class="genre-spine" style="--genre-accent:${colorSet[spineIndex % colorSet.length]}"></span>`;
      }).join("");
      const actions = genre.kind === "custom" ? `<div class="genre-card-actions"><button class="genre-manage" type="button" data-rename-genre="${escapeHTML(genre.id)}">Rename</button><button class="genre-manage" type="button" data-delete-genre="${escapeHTML(genre.id)}">Delete</button></div>` : "";
      return `<article class="genre-card ${group.length ? "" : "is-empty"}" style="--genre-accent:${cleanColor(genre.color)};animation-delay:${Math.min(index, 8) * 25}ms"><button class="genre-open" type="button" data-open-genre="${escapeHTML(genre.name)}" aria-label="Open ${escapeHTML(genre.name)}, ${group.length} books"><div class="genre-card-head"><span class="genre-emoji" aria-hidden="true">${escapeHTML(genre.emoji)}</span><span class="genre-book-count">${group.length}</span></div><h3 class="genre-name">${escapeHTML(genre.name)}</h3><p class="genre-breakdown ${group.length ? "" : "empty-label"}">${breakdown}</p><span class="genre-spines" aria-hidden="true">${spines}</span></button>${actions}</article>`;
    }).join("");
  }
  function renderDetail() {
    const genre = catalog().find(item => normalize(item.name) === normalize(selectedGenre));
    if (!genre) { goBack(); return; }
    const all = booksFor(genre.name);
    let visible = activeStatus === "all" ? [...all] : all.filter(book => book.status === activeStatus);
    visible.sort((a, b) => {
      if (activeSort === "rating") return (Number(b.rating) || 0) - (Number(a.rating) || 0) || a.title.localeCompare(b.title);
      if (activeSort === "author") return a.author.localeCompare(b.author);
      if (activeSort === "date") return (Date.parse(b.createdAt || "") || 0) - (Date.parse(a.createdAt || "") || 0);
      return a.title.localeCompare(b.title);
    });
    const tabs = [["all", "All"], ["want", "Want to Read"], ["reading", "Reading"], ["finished", "Finished"]];
    const cards = visible.length ? visible.map((book, index) => {
      let hash = 0;
      for (const char of String(book.title || "")) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
      const [colorA, colorB] = bookSpreads[hash % bookSpreads.length];
      const rating = Number(book.rating);
      const ratingText = Number.isInteger(rating) && rating >= 1 && rating <= 5 ? `${"★".repeat(rating)}${"☆".repeat(5 - rating)}` : "Not rated";
      return `<article class="detail-book" style="--book-a:${colorA};--book-b:${colorB};animation-delay:${Math.min(index, 8) * 30}ms"><div class="detail-book-cover"><h3>${escapeHTML(book.title)}</h3><p>${escapeHTML(book.author)}</p></div><div class="detail-book-info"><div class="detail-book-meta"><span class="status-badge ${book.status === "reading" ? "reading" : book.status === "finished" ? "finished" : ""}">${escapeHTML(STATUS_LABELS[book.status] || "Want to Read")}</span><span class="detail-book-rating" aria-label="${escapeHTML(ratingText)}">${ratingText}</span></div>${book.notes ? `<p class="detail-book-notes">${escapeHTML(book.notes)}</p>` : ""}</div></article>`;
    }).join("") : `<div class="detail-empty">No ${activeStatus === "all" ? "books" : STATUS_LABELS[activeStatus].toLocaleLowerCase() + " books"} in this genre yet.</div>`;
    detail.style.setProperty("--detail-accent", cleanColor(genre.color));
    detail.innerHTML = `<div class="detail-head"><button class="back-button" type="button" id="back-to-genres">← Back to all genres</button><div class="detail-title-row"><span class="detail-emoji" aria-hidden="true">${escapeHTML(genre.emoji)}</span><div><h2>${escapeHTML(genre.name)}</h2><p>${all.length} ${all.length === 1 ? "book" : "books"} on this shelf</p></div></div></div><div class="detail-controls"><div class="detail-tabs" role="tablist" aria-label="Filter books by status">${tabs.map(([key, label]) => `<button class="detail-tab" type="button" role="tab" data-detail-status="${key}" aria-selected="${activeStatus === key}">${label}</button>`).join("")}</div><label><span class="visually-hidden">Sort books</span><select class="detail-sort" id="detail-sort" aria-label="Sort books"><option value="title" ${activeSort === "title" ? "selected" : ""}>Sort: Title</option><option value="author" ${activeSort === "author" ? "selected" : ""}>Sort: Author</option><option value="rating" ${activeSort === "rating" ? "selected" : ""}>Sort: Rating</option><option value="date" ${activeSort === "date" ? "selected" : ""}>Sort: Date added</option></select></label></div><div class="detail-book-list">${cards}</div>`;
  }
  function openDetail(name) {
    selectedGenre = name;
    activeStatus = "all";
    activeSort = "title";
    overview.hidden = true;
    detail.hidden = false;
    renderDetail();
    document.getElementById("overview-title").focus?.();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function goBack() {
    selectedGenre = "";
    detail.hidden = true;
    overview.hidden = false;
    renderOverview();
  }
  function openGenreForm(genre) {
    form.reset();
    document.getElementById("genre-id").value = genre?.id || "";
    document.getElementById("custom-genre-name").value = genre?.name || "";
    document.getElementById("custom-genre-emoji").value = genre?.emoji || "📚";
    document.getElementById("custom-genre-color").value = cleanColor(genre?.color || "#65866a");
    document.getElementById("genre-dialog-title").textContent = genre ? "Rename genre" : "New genre";
    document.getElementById("save-genre-button").textContent = genre ? "Save changes" : "Save genre";
    dialog.showModal();
    document.getElementById("custom-genre-name").focus();
  }
  function renameGenre(id) {
    const genre = customGenres.find(item => String(item.id) === id);
    if (genre) openGenreForm(genre);
  }
  function deleteGenre(id) {
    const genre = customGenres.find(item => String(item.id) === id);
    if (!genre) return;
    const count = booksFor(genre.name).length;
    const message = count ? `Delete “${genre.name}”? Its ${count} ${count === 1 ? "book will" : "books will"} move to Other.` : `Delete “${genre.name}”?`;
    if (!window.confirm(message)) return;
    books = books.map(book => normalize(book.genre) === normalize(genre.name) ? { ...book, genre: "Other" } : book);
    customGenres = customGenres.filter(item => String(item.id) !== id);
    localStorage.setItem(BOOKS_KEY, JSON.stringify(books));
    writeGenres();
    render();
  }
  function render() {
    updateTheme();
    renderOverview();
    if (selectedGenre && !detail.hidden) renderDetail();
  }

  document.getElementById("add-genre-button").addEventListener("click", () => openGenreForm());
  document.getElementById("genre-search").addEventListener("input", renderOverview);
  document.getElementById("genre-sort").addEventListener("change", renderOverview);
  document.getElementById("theme-toggle").addEventListener("click", () => {
    settings = { ...readSettings(), ...settings, theme: settings.theme === "dark" ? "light" : "dark" };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    updateTheme();
  });
  document.addEventListener("click", event => {
    const openButton = event.target.closest("[data-open-genre]");
    if (openButton) { openDetail(openButton.dataset.openGenre); return; }
    const renameButton = event.target.closest("[data-rename-genre]");
    if (renameButton) { renameGenre(renameButton.dataset.renameGenre); return; }
    const deleteButton = event.target.closest("[data-delete-genre]");
    if (deleteButton) { deleteGenre(deleteButton.dataset.deleteGenre); return; }
    if (event.target.closest("[data-close-genre-dialog]")) dialog.close();
    if (event.target.closest("#back-to-genres")) goBack();
    const tab = event.target.closest("[data-detail-status]");
    if (tab) { activeStatus = tab.dataset.detailStatus; renderDetail(); }
  });
  detail.addEventListener("change", event => {
    if (event.target.id === "detail-sort") { activeSort = event.target.value; renderDetail(); }
  });
  dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const id = document.getElementById("genre-id").value;
    const name = document.getElementById("custom-genre-name").value.trim();
    const duplicate = catalog().find(item => normalize(item.name) === normalize(name) && String(item.id || "") !== id);
    if (duplicate) {
      document.getElementById("custom-genre-name").setCustomValidity("That genre already exists.");
      form.reportValidity();
      document.getElementById("custom-genre-name").setCustomValidity("");
      return;
    }
    const existing = customGenres.find(item => String(item.id) === id);
    const saved = { id: existing?.id || (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`), name, emoji: document.getElementById("custom-genre-emoji").value.trim() || "📚", color: cleanColor(document.getElementById("custom-genre-color").value), createdAt: existing?.createdAt || Date.now() };
    if (existing) {
      books = books.map(book => normalize(book.genre) === normalize(existing.name) ? { ...book, genre: name } : book);
      customGenres = customGenres.map(item => String(item.id) === id ? saved : item);
      localStorage.setItem(BOOKS_KEY, JSON.stringify(books));
      if (normalize(selectedGenre) === normalize(existing.name)) selectedGenre = name;
    } else customGenres.push(saved);
    writeGenres();
    dialog.close();
    render();
  });
  window.addEventListener("storage", event => {
    if (event.key === BOOKS_KEY) books = readArray(BOOKS_KEY);
    if (event.key === GENRES_KEY) customGenres = readArray(GENRES_KEY);
    if (event.key === SETTINGS_KEY) settings = readSettings();
    if ([BOOKS_KEY, GENRES_KEY, SETTINGS_KEY].includes(event.key)) render();
  });
  render();
})();