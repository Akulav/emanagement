// Tema aleasă de utilizator (luminoasă / întunecată), aplicată înainte de afișarea paginii, ca să nu clipească.
// Fără alegere, tema urmează setarea sistemului (prefers-color-scheme, în style.css).
(function () {
  try {
    // preferințele salvate de versiunile de până la 2.0 aveau alt prefix
    Object.keys(localStorage).forEach(function (k) {
      var m = /^[a-z]+\.(theme|openCats)$/.exec(k);
      if (!m || k.indexOf('em.') === 0) return;
      if (localStorage.getItem('em.' + m[1]) === null) localStorage.setItem('em.' + m[1], localStorage.getItem(k));
      localStorage.removeItem(k);
    });
    var t = localStorage.getItem('em.theme');
    if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t);
  } catch (e) {}
})();
