(function () {
  try {
    var t = localStorage.getItem("penai-theme");
    var dark =
      t === "dark" ||
      ((t === null || t === "system") &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    if (dark) document.documentElement.classList.add("dark");
    var a = localStorage.getItem("penai-accent");
    if (a === "cyan" || a === "violet" || a === "mono") {
      document.documentElement.setAttribute("data-accent", a);
    }
  } catch (e) {}
})();
