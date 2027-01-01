// ── Ansicht «Üben» (Build 528): Notator nur zum Anhören und Mitsingen ──
// Aufruf: …/notator/#ueben=<Drive-ID>&titel=<Titel>, z. B. vom Schola-Planer (dort in einem Rahmen). Oberfläche: 280-ueben.js.
// Der Schalter steht so früh fest, weil in dieser Ansicht nichts gespeichert, wiederhergestellt, abgeglichen oder nachgefragt werden darf –
// der Rahmen teilt sich localStorage und sessionStorage mit dem offenen Planer und mit anderen Notator-Tabs.
window._ntUeben = (() => {
  const h = location.hash || '', m = /[#&]ueben=([\w-]{15,})/.exec(h); if (!m) return null;
  let t = ''; try { t = decodeURIComponent((/[#&]titel=([^&]*)/.exec(h) || [])[1] || '').slice(0, 200); } catch (e) {}
  document.body.classList.add('nt-ueben');
  return { id: m[1], titel: t };
})();
