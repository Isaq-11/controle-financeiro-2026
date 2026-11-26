// Aplica o tema salvo antes da primeira pintura (evita piscar claro/escuro).
// Fica em arquivo próprio para a Content-Security-Policy poder proibir scripts inline.
try {
  var t = localStorage.getItem("tema");
  if (t === "light" || t === "dark") document.documentElement.setAttribute("data-theme", t);
} catch (e) { /* armazenamento indisponível */ }
