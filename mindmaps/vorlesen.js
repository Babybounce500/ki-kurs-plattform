/* Vorlesen mit der Web Speech API (ohne Server, ohne Audiodateien). Wiederverwendbar.
 *
 * Vorlesen.verfuegbar                      Browser kann sprechen
 * Vorlesen.saeubern(text)                  entfernt Sternchen, Emojis, Markdown usw.
 * Vorlesen.schlossTexte(titel, raeume)     je Raum ein Sprechtext; raeume: [{t, m, p:[...]}]
 * Vorlesen.sprich(text, fertig, fehler)    liest vor (männliche deutsche Stimme, falls vorhanden)
 * Vorlesen.stopp()
 */
(function (global) {
  'use strict';
  const synth = global.speechSynthesis;
  const verfuegbar = !!(synth && global.SpeechSynthesisUtterance);
  // Die API nennt kein Geschlecht, deshalb geht es nur über die Namen der bekannten Stimmen.
  const MAENNLICH = /conrad|killian|florian|bernd|christoph|kasper|klaus|ralf|stefan|michael|markus|yannick|martin|viktor|hans|jonas|\bmale\b|männlich/i;
  let lauf = 0, aktuell = null;

  function stimme() {
    if (!verfuegbar) return null;
    const de = synth.getVoices().filter(v => /^de([-_]|$)/i.test(v.lang));
    const punkte = v => (MAENNLICH.test(v.name) && !/female|weiblich/i.test(v.name) ? 8 : 0)
      + (/natural|neural|premium|enhanced|erweitert/i.test(v.name) ? 4 : 0) + (/de[-_]DE/i.test(v.lang) ? 2 : 0);
    return de.sort((a, b) => punkte(b) - punkte(a))[0] || null;
  }

  function saeubern(text) {
    return String(text == null ? '' : text)
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/https?:\/\/\S+/g, 'Link')
      .replace(/<[^>]*>/g, ' ')
      .replace(/C#/g, 'C Sharp')
      .replace(/\s*(→|->|=>|⇒)\s*/g, ' zu ')
      .replace(/\s*&\s*/g, ' und ')
      .replace(/\s+=\s+/g, ' gleich ')
      .replace(/(\p{L})\/(\p{L})/gu, '$1 $2')
      .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, ' ')
      .replace(/[*_`~#|^\\{}\[\]<>•·▪►▶✓✔✗✘"„“”«»]/g, ' ')
      .replace(/\s+[-–—]\s+/g, ', ')
      .replace(/\s+([,.;:!?])/g, '$1')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  const satz = t => { t = saeubern(t); return !t ? '' : /[.!?:]$/.test(t) ? t : t + '.'; };

  function schlossTexte(titel, raeume) {
    const ORTE = ['In der Truhe', 'Auf der Schriftrolle', 'Am Schlüssel'];
    return raeume.map((r, i) => [
      i === 0 ? satz('Willkommen in deinem Gedächtnisschloss: ' + titel) : '',
      satz('Raum ' + (i + 1) + ': ' + r.t),
      r.m ? satz('Stell dir vor: ' + r.m) : '',
      ...(r.p || []).map((p, k) => satz(ORTE[k % 3] + ': ' + p)),
      i === raeume.length - 1 && i > 0 ? 'Geh den Weg jetzt noch einmal rückwärts, ohne hinzusehen.' : ''
    ].filter(Boolean).join('\n'));
  }

  function stopp() {
    lauf++;
    aktuell = null;
    if (verfuegbar) synth.cancel();
  }

  function sprich(text, fertig, fehler) {
    stopp();
    if (!verfuegbar) { if (fehler) fehler(); return; }
    const meiner = lauf;
    // Satz für Satz: lange Texte brechen in manchen Browsern mitten im Vortrag ab.
    const teile = String(text).split(/\n|(?<=[.!?])\s+(?=\p{Lu})/u).map(saeubern).filter(Boolean);
    const weiter = i => {
      if (meiner !== lauf) return;
      if (i >= teile.length) { if (fertig) fertig(); return; }
      const u = new global.SpeechSynthesisUtterance(teile[i]);
      const v = stimme();
      if (v) u.voice = v;
      u.lang = v ? v.lang : 'de-DE';
      u.rate = global.Vorlesen.tempo;
      u.onend = () => weiter(i + 1);
      u.onerror = () => { if (meiner === lauf && fehler) fehler(); };
      aktuell = u;           // Referenz halten, sonst verliert Chrome das Ende-Ereignis
      synth.speak(u);
    };
    weiter(0);
  }

  if (verfuegbar) { synth.getVoices(); global.addEventListener('pagehide', stopp); }
  global.Vorlesen = { tempo: 1.5, verfuegbar, stimme, saeubern, schlossTexte, sprich, stopp };
})(typeof window !== 'undefined' ? window : globalThis);
