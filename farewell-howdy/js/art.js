/* ============================================================
   ART — inline SVG helpers (placeholder-friendly, zero dependencies)
   ============================================================ */
(function () {
  'use strict';
  const FH = (window.FH = window.FH || {});
  const Art = {};

  Art.icon = function (name, cls) {
    return `<svg class="icon ${cls || ''}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  };

  Art.mascot = function (which, cls, alt) {
    const src = which === 'moon' ? 'img/farewell-moon-mr-sad-cookie.png' : 'img/howdy-hank.png';
    const label = alt || (which === 'moon' ? 'Mr. Sad Cookie (Farewell moon mascot)' : 'Howdy Hank (cowboy mascot)');
    return `<img class="mascot ${cls || ''}" src="${src}" alt="${label}" loading="lazy" decoding="async" draggable="false">`;
  };
  // Back-compat: Howdy Hank
  Art.howdy = function (cls) { return Art.mascot('hank', cls); };

  Art.crowd = function () {
    // Deterministic little crowd of heads and raised hands.
    let out = '<svg viewBox="0 0 800 100" preserveAspectRatio="none" aria-hidden="true"><g fill="#0b0908">';
    const xs = [24, 72, 118, 168, 214, 266, 312, 364, 410, 458, 506, 556, 604, 654, 700, 748, 788];
    xs.forEach((x, i) => {
      const r = 18 + ((i * 7) % 9);
      const y = 88 - ((i * 11) % 18);
      out += `<circle cx="${x}" cy="${y}" r="${r}"/>`;
      out += `<path d="M${x - r - 8} 104 q${r + 8} -${28 + (i % 3) * 7} ${(r + 8) * 2} 0z"/>`;
      if (i % 3 === 0) out += `<path d="M${x + r + 6} 58 l-4 -34 7 0 4 20 2 -22 7 1 -2 24 5 -14 6 2 -8 30z"/>`;
      if (i % 4 === 1) out += `<circle cx="${x - r}" cy="${y - r - 12}" r="7"/>`;
    });
    out += '</g></svg>';
    return out;
  };

  Art.band = function () {
    // A power trio, a singer, and far too many amps.
    return `
      <svg class="venue__band" viewBox="0 0 560 180" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
        <g fill="#0c0a0c">
          <!-- amp stacks -->
          <rect x="20" y="96" width="62" height="76" rx="3"/><rect x="26" y="102" width="50" height="26" fill="#1d1819"/><rect x="26" y="134" width="50" height="26" fill="#1d1819"/>
          <circle cx="51" cy="114" r="8" fill="#2b2324"/><circle cx="51" cy="146" r="8" fill="#2b2324"/>
          <rect x="478" y="78" width="64" height="94" rx="3"/><rect x="484" y="84" width="52" height="32" fill="#1d1819"/><rect x="484" y="122" width="52" height="40" fill="#1d1819"/>
          <circle cx="510" cy="100" r="10" fill="#2b2324"/><circle cx="510" cy="142" r="11" fill="#2b2324"/>
          <path d="M478 70 l64 -8 2 12 -66 8z" fill="#171315"/>
          <!-- drummer -->
          <circle cx="284" cy="50" r="17"/>
          <path d="M254 78 q30 -22 60 0v30 q-30 14 -60 0z"/>
          <circle cx="232" cy="66" r="21" fill="none" stroke="#2d2628" stroke-width="5"/><line x1="232" y1="45" x2="262" y2="62" stroke="#0c0a0c" stroke-width="3"/>
          <circle cx="336" cy="60" r="17" fill="none" stroke="#2d2628" stroke-width="5"/><line x1="336" y1="43" x2="310" y2="62" stroke="#0c0a0c" stroke-width="3"/>
          <rect x="250" y="118" width="18" height="46" rx="6"/><rect x="300" y="118" width="18" height="46" rx="6"/>
          <!-- guitarist left -->
          <circle cx="130" cy="68" r="18"/>
          <path d="M102 92 q28 -16 56 0l10 58 q-38 18 -76 0z"/>
          <rect x="112" y="140" width="20" height="34" rx="5"/><rect x="140" y="140" width="20" height="34" rx="5"/>
          <path d="M150 108 l50 24 -8 16 -48 -18z" fill="#1a1518"/>
          <path d="M186 126 l56 -14 8 16 -58 22z"/>
          <ellipse cx="180" cy="144" rx="28" ry="20" transform="rotate(-12 180 144)" fill="#211a1d" stroke="#4a3d40" stroke-width="2"/>
          <path d="M202 126 l62 -34 6 8 -56 40z" fill="#2d2427"/>
          <!-- singer center -->
          <circle cx="282" cy="62" r="17"/>
          <path d="M256 84 q26 -14 52 0l10 54 q-36 16 -72 0z"/>
          <rect x="262" y="132" width="18" height="42" rx="5"/><rect x="284" y="132" width="18" height="42" rx="5"/>
          <path d="M268 96 l-28 22 8 12 30 -20z" fill="#0c0a0c"/>
          <line x1="242" y1="72" x2="244" y2="150" stroke="#3d3437" stroke-width="4"/><circle cx="242" cy="70" r="7" fill="#2d2628"/>
          <path d="M296 100 q26 28 -8 42" fill="none" stroke="#0c0a0c" stroke-width="11" stroke-linecap="round"/>
          <!-- bassist right -->
          <circle cx="424" cy="66" r="18"/>
          <path d="M396 90 q28 -16 56 0l8 56 q-36 18 -72 0z"/>
          <rect x="404" y="138" width="20" height="36" rx="5"/><rect x="432" y="138" width="20" height="36" rx="5"/>
          <path d="M418 112 l58 -20 6 15 -58 26z" fill="#1a1518"/>
          <ellipse cx="458" cy="134" rx="26" ry="18" transform="rotate(-10 458 134)" fill="#211a1d" stroke="#4a3d40" stroke-width="2"/>
          <path d="M424 98 l74 -24 4 9 -74 28z" fill="#2d2427"/>
        </g>
        <g fill="none" stroke-linecap="round" opacity=".7">
          <path d="M54 176 q50 -22 104 -8" stroke="#e0472f" stroke-width="2"/>
          <path d="M382 176 q44 -18 86 -4" stroke="#7c65c4" stroke-width="2"/>
        </g>
      </svg>`;
  };

  /* ---------------- County assessor Zoom portrait ---------------- */
  Art.governor = function (finalNotice) {
    return `
      <svg viewBox="0 0 480 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="govWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#26313a"/><stop offset="1" stop-color="#151c22"/></linearGradient>
          <linearGradient id="govCoat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c2a33"/><stop offset="1" stop-color="#16151b"/></linearGradient>
        </defs>
        <rect width="480" height="360" fill="url(#govWall)"/>
        <!-- bookshelf -->
        <rect x="18" y="24" width="112" height="246" fill="#1d1713" stroke="#0a0807" stroke-width="4"/>
        <g fill="#7a4e31"><rect x="26" y="34" width="13" height="44"/><rect x="42" y="40" width="10" height="38" fill="#9b3b2e"/><rect x="55" y="30" width="15" height="48" fill="#3e5a6b"/><rect x="73" y="38" width="9" height="40" fill="#c49a4a"/><rect x="85" y="32" width="14" height="46"/><rect x="102" y="40" width="11" height="38" fill="#505d47"/></g>
        <g fill="#3c5a6e"><rect x="26" y="104" width="16" height="42"/><rect x="45" y="98" width="11" height="48" fill="#964435"/><rect x="59" y="108" width="12" height="38" fill="#c7a250"/><rect x="74" y="100" width="14" height="46"/><rect x="91" y="106" width="12" height="40" fill="#49634c"/></g>
        <g fill="#8b5c36"><rect x="26" y="172" width="12" height="46"/><rect x="42" y="166" width="14" height="52" fill="#4e6374"/><rect x="60" y="174" width="11" height="44" fill="#9f3f31"/><rect x="75" y="168" width="16" height="50"/><rect x="94" y="176" width="10" height="42" fill="#caa655"/></g>
        <!-- flag -->
        <rect x="374" y="22" width="5" height="150" fill="#c8b17a"/><path d="M379 30 q36 -12 72 0 v64 q-36 -12 -72 0z" fill="#b93529"/><path d="M379 44 h72 M379 58 h72 M379 72 h72" stroke="#f1e6cf" stroke-width="5" opacity=".85"/><rect x="379" y="28" width="30" height="30" fill="#27385a"/>
        <!-- framed ancestor portrait -->
        <rect x="186" y="26" width="86" height="104" fill="#0c0a09" stroke="#8d6c3e" stroke-width="6"/>
        <rect x="196" y="36" width="66" height="84" fill="#d6c7a6"/>
        <circle cx="229" cy="66" r="17" fill="#b9a88a"/>
        <path d="M208 120 q21 -38 42 0z" fill="#5f5345"/>
        <path d="M214 60 q15 -18 30 0" fill="none" stroke="#57493b" stroke-width="6"/>
        <text x="229" y="132" text-anchor="middle" font-family="Georgia, serif" font-size="9" fill="#e9dcc4">JACKSON COUNTY, 2023</text>
        <!-- desk -->
        <rect x="0" y="262" width="480" height="98" fill="#39251a"/>
        <rect x="0" y="254" width="480" height="14" fill="#523524"/>
        <rect x="330" y="236" width="98" height="24" rx="3" fill="#11161a" stroke="#5a6b76" stroke-width="2" transform="skewX(-12)"/>
        <rect x="338" y="242" width="82" height="12" fill="#293a46" transform="skewX(-12)"/>
        <rect x="52" y="214" width="86" height="46" rx="3" fill="#e7dcc4" stroke="#0f0c0a" stroke-width="3" transform="rotate(-4 52 214)"/>
        <path d="M64 228 h58 M64 237 h44 M64 246 h50" stroke="#5c4f41" stroke-width="3" transform="rotate(-4 52 214)"/>
        <!-- chair -->
        <rect x="200" y="138" width="150" height="160" rx="22" fill="#3c1e1c" stroke="#0d0a09" stroke-width="5"/>
        <rect x="214" y="150" width="122" height="130" rx="12" fill="#572a26"/>
        <!-- governor body -->
        <path d="M166 360 q6 -118 54 -142 q30 -14 62 0 q48 24 54 142z" fill="url(#govCoat)" stroke="#0b0908" stroke-width="5"/>
        <!-- coat lapels & waistcoat -->
        <path d="M238 222 l-22 138 h26 l10 -98 8 98 h28 l-20 -138z" fill="#7a2730" stroke="#0b0908" stroke-width="4"/>
        <path d="M236 226 l22 18 -18 28 -16 -32z M270 226 l-16 18 20 28 14 -32z" fill="#3e3a46" stroke="#0b0908" stroke-width="4"/>
        <circle cx="252" cy="278" r="4" fill="#e7b64b"/><circle cx="252" cy="300" r="4" fill="#e7b64b"/><circle cx="252" cy="322" r="4" fill="#e7b64b"/>
        <!-- cravat -->
        <path d="M232 208 q22 26 44 0 l10 22 q-28 28 -62 0z" fill="#f1e9d7" stroke="#0b0908" stroke-width="4"/>
        <path d="M242 220 q12 12 26 0 M250 240 l4 28 5 -28" fill="none" stroke="#b7ad97" stroke-width="3"/>
        <!-- head -->
        <ellipse cx="254" cy="172" rx="44" ry="50" fill="#e8b68e" stroke="#0b0908" stroke-width="5"/>
        <!-- ears -->
        <circle cx="208" cy="174" r="10" fill="#e8b68e" stroke="#0b0908" stroke-width="4"/><circle cx="300" cy="174" r="10" fill="#e8b68e" stroke="#0b0908" stroke-width="4"/>
        <!-- hair / receding -->
        <path d="M212 158 q6 -36 42 -38 q38 2 44 38 q-12 -20 -36 -22 q-34 -2 -50 22z" fill="#3d2b24" stroke="#0b0908" stroke-width="4"/>
        <path d="M218 160 q4 -12 14 -16 M292 160 q-4 -12 -14 -16" fill="none" stroke="#8d7a6b" stroke-width="4" stroke-linecap="round"/>
        <!-- mutton chops -->
        <path d="M212 174 q0 32 22 40 l4 -16 q-14 -8 -13 -26z" fill="#4a3329" stroke="#0b0908" stroke-width="3"/>
        <path d="M296 174 q0 32 -22 40 l-4 -16 q14 -8 13 -26z" fill="#4a3329" stroke="#0b0908" stroke-width="3"/>
        <!-- brows -->
        <path d="M226 158 q12 -8 24 -2 M260 156 q12 -6 24 2" fill="none" stroke="#3d2b24" stroke-width="5" stroke-linecap="round"/>
        <!-- eyes -->
        <ellipse cx="238" cy="170" rx="7" ry="8" fill="#fffdf6" stroke="#0b0908" stroke-width="3"/><circle cx="239" cy="172" r="3.5" fill="#17120f"/>
        <ellipse cx="272" cy="170" rx="7" ry="8" fill="#fffdf6" stroke="#0b0908" stroke-width="3"/><circle cx="271" cy="172" r="3.5" fill="#17120f"/>
        <!-- nose -->
        <path d="M254 170 q6 14 -4 20 q8 4 14 0" fill="none" stroke="#0b0908" stroke-width="4" stroke-linecap="round"/>
        <!-- mouth -->
        <path d="M238 200 q16 ${finalNotice ? '-8' : '8'} 32 0" fill="none" stroke="#0b0908" stroke-width="4" stroke-linecap="round"/>
        ${finalNotice
          ? '<path d="M232 197 q22 -14 44 0 l-6 6 q-16 -6 -32 0z" fill="#3d2b24"/>'
          : '<path d="M238 203 q16 8 32 0" fill="none" stroke="#b97a6b" stroke-width="3"/>'}
        <!-- hand gesturing -->
        <path d="M330 262 q38 -10 48 -32 q10 -16 22 -4 q10 12 -4 30 q-20 28 -60 32z" fill="#2d2a33" stroke="#0b0908" stroke-width="5"/>
        <ellipse cx="398" cy="228" rx="17" ry="15" fill="#e8b68e" stroke="#0b0908" stroke-width="4" transform="rotate(-24 398 228)"/>
        <path d="M389 219 l5 12 M397 215 l5 13 M405 218 l4 11" stroke="#0b0908" stroke-width="3" stroke-linecap="round"/>
      </svg>`;
  };

  /* ---------------- Leeds map ---------------- */
  Art.map = function (states, selectedId) {
    const locs = FH.MAP_LOCATIONS;
    let pins = '';
    locs.forEach((loc, i) => {
      const st = states[loc.id] || 'is-locked';
      const cls = `map-pin ${st}${selectedId === loc.id ? ' is-selected' : ''}`;
      pins += `
        <g class="${cls}" data-loc="${loc.id}" transform="translate(${loc.x} ${loc.y})" tabindex="0" role="button" aria-label="${loc.name}">
          <circle class="map-pin__hit" cx="0" cy="0" r="34"/>
          <ellipse cx="0" cy="5" rx="18" ry="7" fill="rgba(0,0,0,.22)"/>
          <circle class="map-pin__dot" cx="0" cy="0" r="18"/>
          <text class="map-pin__num" x="0" y="0.5">${i + 1}</text>
          <text class="map-pin__label" x="0" y="38">${loc.tag === 'HOME BASE' ? 'FAREWELL/HOWDY' : loc.name.toUpperCase()}</text>
        </g>`;
    });
    return `
      <svg class="map-svg" viewBox="0 0 760 480" role="img" aria-label="Stylized map of the Leeds Industrial District">
        <defs>
          <pattern id="fieldDots" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#b6a583" opacity=".7"/></pattern>
          <pattern id="mapGrid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="#c7b795" stroke-width="1"/></pattern>
        </defs>
        <rect width="760" height="480" fill="#e7dcc4"/>
        <rect width="760" height="480" fill="url(#mapGrid)" opacity=".55"/>
        <!-- fields / greenhouse plots -->
        <g>
          <rect x="118" y="58" width="130" height="92" fill="#d6d0a6" stroke="#9c9073" stroke-width="1.5" opacity=".85"/>
          <rect x="126" y="66" width="50" height="28" fill="none" stroke="#8e9d83" stroke-width="2" transform="skewX(-8)"/>
          <rect x="182" y="66" width="50" height="28" fill="none" stroke="#8e9d83" stroke-width="2" transform="skewX(-8)"/>
          <rect x="126" y="102" width="50" height="28" fill="none" stroke="#8e9d83" stroke-width="2" transform="skewX(-8)"/>
          <rect x="182" y="102" width="50" height="28" fill="none" stroke="#8e9d83" stroke-width="2" transform="skewX(-8)"/>
          <text x="134" y="146" font-family="'IBM Plex Mono', monospace" font-size="8" fill="#77694f" letter-spacing="1">OLD FLOWER FIELDS</text>
        </g>
        <!-- cemetery plots -->
        <g>
          <rect x="426" y="306" width="118" height="96" rx="3" fill="#cfd5b5" stroke="#7d8a68" stroke-width="2"/>
          <g fill="#8d9a7d">
            <rect x="440" y="322" width="7" height="12" rx="3"/><rect x="458" y="322" width="7" height="12" rx="3"/><rect x="476" y="322" width="7" height="12" rx="3"/><rect x="494" y="322" width="7" height="12" rx="3"/><rect x="512" y="322" width="7" height="12" rx="3"/>
            <rect x="440" y="344" width="7" height="12" rx="3"/><rect x="458" y="344" width="7" height="12" rx="3"/><rect x="476" y="344" width="7" height="12" rx="3"/><rect x="494" y="344" width="7" height="12" rx="3"/><rect x="512" y="344" width="7" height="12" rx="3"/>
            <rect x="440" y="366" width="7" height="12" rx="3"/><rect x="458" y="366" width="7" height="12" rx="3"/><rect x="476" y="366" width="7" height="12" rx="3"/><rect x="494" y="366" width="7" height="12" rx="3"/><rect x="512" y="366" width="7" height="12" rx="3"/>
          </g>
          <text x="436" y="396" font-family="'IBM Plex Mono', monospace" font-size="7.5" fill="#5d6b50" letter-spacing="1">LEEDS CEMETERY · 1910–1934</text>
        </g>
        <!-- hospital ruins footprint -->
        <g>
          <path d="M600 204 h96 v46 h-32 v-20 h-24 v42 h-40 v-28 h-28 v-22 h28z" fill="#cdbfa9" stroke="#8b7a63" stroke-width="2" stroke-dasharray="5 3"/>
          <text x="604" y="194" font-family="'IBM Plex Mono', monospace" font-size="8" fill="#6e5d48" letter-spacing="1">OLD TB HOSPITAL (RUINS)</text>
        </g>
        <!-- roller rink footprint -->
        <g>
          <rect x="510" y="88" width="88" height="66" rx="8" fill="#c9b99e" stroke="#85755e" stroke-width="2"/>
          <ellipse cx="554" cy="121" rx="27" ry="15" fill="none" stroke="#8f7b61" stroke-width="2" stroke-dasharray="4 3"/>
          <text x="514" y="82" font-family="'IBM Plex Mono', monospace" font-size="8" fill="#6e5d48" letter-spacing="1">ROLLERDOG (OLD SITE)</text>
        </g>
        <!-- industrial blocks -->
        <g fill="#d3c4a8" stroke="#a08f75" stroke-width="1.5">
          <rect x="46" y="368" width="54" height="34"/><rect x="106" y="382" width="44" height="34"/><rect x="248" y="352" width="48" height="26"/><rect x="262" y="386" width="82" height="44"/><rect x="570" y="370" width="70" height="48"/><rect x="644" y="340" width="64" height="40"/>
        </g>
        <g font-family="'IBM Plex Mono', monospace" font-size="7" fill="#8b7a63" letter-spacing="1">
          <text x="48" y="390">WAREHOUSE</text><text x="268" y="412">BOX CAR YARD</text><text x="576" y="398">STEEL WORKS</text><text x="648" y="364">DEPOT</text>
        </g>
        <!-- rail spur -->
        <path d="M-10 440 C 140 430 232 386 302 298 S 470 160 770 104" fill="none" stroke="#5d5145" stroke-width="7"/>
        <path d="M-10 440 C 140 430 232 386 302 298 S 470 160 770 104" fill="none" stroke="#e7dcc4" stroke-width="2.5" stroke-dasharray="2 10"/>
        <g transform="translate(558 142) rotate(-23)">
          <rect x="-22" y="-11" width="44" height="20" rx="4" fill="#7a4a34" stroke="#3c2c22" stroke-width="2"/>
          <rect x="-17" y="-6" width="11" height="8" fill="#dccba7"/><rect x="-2" y="-6" width="11" height="8" fill="#dccba7"/>
          <circle cx="-12" cy="11" r="4" fill="#2a221c"/><circle cx="12" cy="11" r="4" fill="#2a221c"/>
        </g>
        <text x="368" y="118" font-family="'IBM Plex Mono', monospace" font-size="8.5" fill="#6b5c49" letter-spacing="1.5" transform="rotate(-18 368 118)">RAIL SPUR · SOMETIMES TRAINS STOP THE AUDIENCE</text>
        <!-- 37th street -->
        <path d="M-10 276 C 120 260 236 252 352 252 S 560 226 770 198" fill="none" stroke="#c9b896" stroke-width="26"/>
        <path d="M-10 276 C 120 260 236 252 352 252 S 560 226 770 198" fill="none" stroke="#f3ead8" stroke-width="4" stroke-dasharray="14 12"/>
        <text x="44" y="250" font-family="'IBM Plex Mono', monospace" font-size="9" fill="#6f604e" letter-spacing="1.5" transform="rotate(-7 44 250)">37TH ST (OLD ROUTE 56)</text>
        <!-- stadium drive -->
        <path d="M-10 342 C 150 338 320 340 470 342 S 650 344 770 334" fill="none" stroke="#bfae8c" stroke-width="36"/>
        <path d="M-10 342 C 150 338 320 340 470 342 S 650 344 770 334" fill="none" stroke="#f7efdd" stroke-width="4" stroke-dasharray="18 14"/>
        <text x="268" y="333" font-family="'IBM Plex Mono', monospace" font-size="10" fill="#5e5041" letter-spacing="2">STADIUM DR · 6515</text>
        <!-- telegraph pole + wires -->
        <g stroke="#6f675f" stroke-width="1.4" fill="none" opacity=".8">
          <path d="M352 252 Q 300 190 300 120 M352 252 Q 392 190 430 150"/>
          <path d="M352 252 v-30 M343 225 h18 M345 218 h14"/>
        </g>
        <!-- groundwater / creek squiggle -->
        <path class="map-water" d="M660 480 C 620 420 690 380 660 320 S 690 240 730 210" fill="none" stroke="#8fb5b0" stroke-width="10" stroke-linecap="round" opacity=".65"/>
        <!-- compass -->
        <g transform="translate(718 46)">
          <circle r="17" fill="#efe5d1" stroke="#1b1714" stroke-width="2"/>
          <path d="M0 -12 L5 2 L0 -1 L-5 2z" fill="#e0472f"/><text y="13" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="7" font-weight="700" fill="#1b1714">N</text>
        </g>
        <text x="28" y="464" font-family="'IBM Plex Mono', monospace" font-size="8" fill="#8a7b64" letter-spacing="1.5">NOT TO SCALE (LIKE THE RENT)</text>
        <text x="400" y="300" class="map-big-label" text-anchor="middle">LEEDS INDUSTRIAL DISTRICT</text>
        ${pins}
      </svg>`;
  };

  /* ---------------- Ending art ---------------- */
  Art.endingArt = function (kind) {
    if (kind === 'rose') {
      return `
        <div class="art-scene art-scene--rose">
          <div class="art-speaker"></div>
          ${Art.mascot('hank', 'art-rose-hank')}
          ${Art.mascot('moon', 'art-rose-moon')}
          <svg class="art-big-rose" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-rose"/></svg>
          <div class="art-crowd"></div>
        </div>`;
    }
    if (kind === 'wall') {
      return `
        <div class="art-scene art-scene--wall">
          <div class="wall-chalk">
            <div class="wall-chalk__stage"></div>
            <div class="wall-chalk__crowd"></div>
            <svg class="wall-chalk__rose" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-rose"/></svg>
            ${Art.mascot('hank', 'wall-chalk__hank')}
            ${Art.mascot('moon', 'wall-chalk__moon')}
          </div>
        </div>`;
    }
    return `
      <div class="art-scene art-scene--box">
        <div class="story-box">
          ${Art.mascot('hank', 'story-box__hank')}
          ${Art.mascot('moon', 'story-box__moon')}
          <div class="story-box__label"><b>RETURN TO SENDER</b><small>LEEDS INDUSTRIAL DISTRICT · KCMO</small></div>
        </div>
      </div>`;
  };

  FH.Art = Art;
})();
