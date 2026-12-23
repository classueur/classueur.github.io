if (location.protocol === "https:" && location.hostname === "classueur.github.io" && navigator.onLine) {
  const math = document.createElement("script");
  math.src = "https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-mml-chtml.js";
  document.body.append(math);
}
