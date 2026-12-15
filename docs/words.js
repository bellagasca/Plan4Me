// Fills [data-word] elements from docs/my-words.js. Empty answers show a gray reminder.
(function () {
  var words = window.MY_WORDS || {};
  document.querySelectorAll("[data-word]").forEach(function (el) {
    var value = (words[el.getAttribute("data-word")] || "").trim();
    if (value) {
      el.textContent = value;
      el.classList.remove("todo");
    } else if (!el.textContent.trim()) {
      el.textContent = "Write this in your own words in docs/my-words.js";
      el.classList.add("todo");
    }
  });
  if (words.liveTool) {
    document.querySelectorAll("[data-live-link]").forEach(function (a) {
      a.href = words.liveTool;
    });
  }
  if (words.name) document.title = document.title.replace("Bella Gasca", words.name);
})();
