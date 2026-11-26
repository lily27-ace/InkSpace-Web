(() => {
  const SETTINGS_KEY = "my-reading-list-settings-v1";
  const themeToggle = document.getElementById("theme-toggle");

  function readSettings() {
    try {
      const settings = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
      return settings && typeof settings === "object" ? settings : {};
    } catch {
      return {};
    }
  }

  function updateTheme() {
    const theme = readSettings().theme === "dark" ? "dark" : "light";
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = theme === "dark" ? "#0F1A14" : "#D5E2CF";
    themeToggle.setAttribute("aria-label", `Switch to ${theme === "dark" ? "light" : "dark"} mode`);
  }

  themeToggle.addEventListener("click", () => {
    const settings = readSettings();
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({
      ...settings,
      theme: settings.theme === "dark" ? "light" : "dark"
    }));
    updateTheme();
  });

  window.addEventListener("storage", event => {
    if (event.key === SETTINGS_KEY) updateTheme();
  });

  updateTheme();
})();
