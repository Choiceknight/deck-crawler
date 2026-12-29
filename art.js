'use strict';

/* Original anime trading-card illustrations.
   Inspired by the close-up, full-frame look of anime card art.
   Drawings are original and do not copy Cardfight!! Vanguard cards or characters.
   Unique line heroes keep the same face, hair, and eyes as they evolve. */

const INK = '#1a1220';
let GRAD = 0;
let CALL = 0;

function svgWrap(body, vb) {
  if (vb) {
    return `<svg class="illust" viewBox="${vb}" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;
  }
  return `<svg class="illust" viewBox="0 0 278 168" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><g transform="translate(-41 0)">${body}</g></svg>`;
}

function sky(top, bot, extra) {
  const id = 'sky' + (++GRAD);
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bot}"/></linearGradient></defs>
    <rect width="360" height="168" fill="url(#${id})"/>${extra || ''}`;
}

function rays(color) {
  return `<g opacity=".28">${[0, 28, 56, 84, 112, 140].map(function (a) {
    return `<path d="M180 78 L${180 + Math.cos(a) * 220} ${78 + Math.sin(a) * 160} L${180 + Math.cos(a + 10) * 220} ${78 + Math.sin(a + 10) * 160} Z" fill="${color}"/>`;
  }).join('')}</g>`;
}

function ground(color) {
  return `<path d="M0 128 C70 112 120 142 190 124 C250 110 300 136 360 118 L360 168 L0 168 Z" fill="${color}"/>`;
}

function eye(x, y, iris, tilt) {
  const t = tilt || 0;
  return `<g transform="translate(${x} ${y}) rotate(${t})">
    <path d="M-18 1 Q-7 -14 4 -10 Q15 -14 19 1 Q9 13 -2 12 Q-13 10 -18 1 Z" fill="#fff" stroke="${INK}" stroke-width="2"/>
    <ellipse cx="1" cy="1.2" rx="8.2" ry="9.4" fill="${iris}"/>
    <ellipse cx="1.6" cy="2" rx="3.8" ry="5.2" fill="#140f18"/>
    <circle cx="-2" cy="-2.6" r="2.6" fill="#fff"/>
    <circle cx="3.6" cy="3.6" r="1.2" fill="#fff" opacity=".85"/>
    <path d="M-19 0 Q-4 -16 18 -2" fill="none" stroke="${INK}" stroke-width="3.4" stroke-linecap="round"/>
    <path d="M-13 -9 L-18 -15 M-2 -12 L-3 -18 M9 -10 L14 -16" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>
  </g>`;
}

function hairBack(cx, cy, o) {
  const h = o.hair;
  const hi = o.hairHi || '#ffffff55';
  if (o.hairStyle === 'long') {
    return `<path d="M${cx - 62} ${cy + 6} C${cx - 86} ${cy + 48} ${cx - 78} ${cy + 118} ${cx - 34} ${cy + 132} L${cx + 40} ${cy + 132} C${cx + 86} ${cy + 112} ${cx + 88} ${cy + 46} ${cx + 60} ${cy + 4} Z" fill="${h}" stroke="${INK}" stroke-width="2.6"/>
      <path d="M${cx - 48} ${cy + 36} C${cx - 58} ${cy + 86} ${cx - 40} ${cy + 118} ${cx - 22} ${cy + 124}" fill="none" stroke="${hi}" stroke-width="5"/>
      <path d="M${cx + 46} ${cy + 28} C${cx + 58} ${cy + 78} ${cx + 42} ${cy + 112} ${cx + 24} ${cy + 120}" fill="none" stroke="${hi}" stroke-width="4" opacity=".7"/>`;
  }
  if (o.hairStyle === 'spiky') {
    return `<path d="M${cx - 58} ${cy + 18} L${cx - 78} ${cy - 8} L${cx - 46} ${cy - 2} L${cx - 52} ${cy - 46} L${cx - 22} ${cy - 16} L${cx - 10} ${cy - 62} L${cx + 8} ${cy - 22} L${cx + 28} ${cy - 68} L${cx + 36} ${cy - 18} L${cx + 68} ${cy - 48} L${cx + 58} ${cy - 4} L${cx + 82} ${cy + 10} L${cx + 54} ${cy + 28} Z" fill="${h}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M${cx - 8} ${cy - 48} L${cx + 2} ${cy - 18}" stroke="${hi}" stroke-width="4" stroke-linecap="round"/>`;
  }
  if (o.hairStyle === 'hood') {
    return `<path d="M${cx - 70} ${cy + 52} Q${cx} ${cy - 86} ${cx + 70} ${cy + 52} L${cx + 58} ${cy + 68} Q${cx} ${cy - 42} ${cx - 58} ${cy + 68} Z" fill="${o.hood || h}" stroke="${INK}" stroke-width="2.8"/>
      <path d="M${cx - 40} ${cy - 18} Q${cx} ${cy - 52} ${cx + 36} ${cy - 16}" fill="none" stroke="#ffffff44" stroke-width="5"/>`;
  }
  return `<path d="M${cx - 60} ${cy + 22} Q${cx - 66} ${cy - 58} ${cx} ${cy - 66} Q${cx + 66} ${cy - 58} ${cx + 60} ${cy + 24} Q${cx + 18} ${cy - 8} ${cx - 60} ${cy + 22} Z" fill="${h}" stroke="${INK}" stroke-width="2.6"/>
    <path d="M${cx - 18} ${cy - 48} Q${cx + 6} ${cy - 28} ${cx + 22} ${cy - 46}" fill="none" stroke="${hi}" stroke-width="4"/>`;
}

function hairFront(cx, cy, o) {
  const h = o.hair;
  const hi = o.hairHi || '#ffffff66';
  if (o.hairStyle === 'hood') return '';
  if (o.hairStyle === 'long') {
    return `<path d="M${cx - 54} ${cy - 18} C${cx - 42} ${cy - 2} ${cx - 20} ${cy - 8} ${cx - 4} ${cy - 20} C${cx + 8} ${cy - 4} ${cx + 26} ${cy - 6} ${cx + 52} ${cy - 20} L${cx + 46} ${cy - 8} C${cx + 20} ${cy + 2} ${cx - 10} ${cy} ${cx - 48} ${cy - 10} Z" fill="${h}" stroke="${INK}" stroke-width="2.2"/>
      <path d="M${cx - 16} ${cy - 36} Q${cx + 2} ${cy - 18} ${cx + 14} ${cy - 32}" fill="none" stroke="${hi}" stroke-width="3.2"/>
      <path d="M${cx - 58} ${cy + 8} Q${cx - 66} ${cy + 48} ${cx - 48} ${cy + 78}" fill="${h}" stroke="${INK}" stroke-width="2"/>`;
  }
  if (o.hairStyle === 'spiky') {
    return `<path d="M${cx - 50} ${cy - 10} L${cx - 30} ${cy - 36} L${cx - 16} ${cy - 14} L${cx} ${cy - 44} L${cx + 16} ${cy - 16} L${cx + 38} ${cy - 34} L${cx + 48} ${cy - 8} Z" fill="${h}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M${cx - 6} ${cy - 38} L${cx + 4} ${cy - 16}" stroke="${hi}" stroke-width="3"/>`;
  }
  return `<path d="M${cx - 52} ${cy - 14} Q${cx - 8} ${cy - 40} ${cx + 50} ${cy - 12} L${cx + 38} ${cy - 2} Q${cx} ${cy - 20} ${cx - 34} ${cy - 2} Z" fill="${h}" stroke="${INK}" stroke-width="2.2"/>
    <path d="M${cx - 4} ${cy - 30} Q${cx + 10} ${cy - 16} ${cx + 18} ${cy - 28}" fill="none" stroke="${hi}" stroke-width="3"/>`;
}

function face(cx, cy, o) {
  const skin = o.skin || '#f3c7a6';
  const shade = o.skinShadow || '#e0a888';
  let h = hairBack(cx, cy, o);
  h += `<ellipse cx="${cx - 54}" cy="${cy + 10}" rx="9" ry="14" fill="${skin}" stroke="${INK}" stroke-width="2.2"/>
    <ellipse cx="${cx + 54}" cy="${cy + 10}" rx="9" ry="14" fill="${skin}" stroke="${INK}" stroke-width="2.2"/>
    <path d="M${cx - 46} ${cy - 8} Q${cx - 52} ${cy + 22} ${cx - 34} ${cy + 50} Q${cx - 8} ${cy + 72} ${cx + 8} ${cy + 70} Q${cx + 36} ${cy + 64} ${cx + 48} ${cy + 36} Q${cx + 56} ${cy + 10} ${cx + 46} ${cy - 10} Q${cx + 8} ${cy - 36} ${cx - 46} ${cy - 8} Z" fill="${skin}" stroke="${INK}" stroke-width="2.8"/>`;
  h += `<path d="M${cx - 28} ${cy - 18} Q${cx} ${cy - 28} ${cx + 34} ${cy - 14} L${cx + 28} ${cy + 2} Q${cx} ${cy - 10} ${cx - 24} ${cy + 2} Z" fill="${shade}" opacity=".35"/>`;
  h += `<path d="M${cx + 18} ${cy + 28} Q${cx + 34} ${cy + 40} ${cx + 22} ${cy + 54}" fill="${shade}" opacity=".28"/>`;
  h += `<path d="M${cx - 32} ${cy - 10} Q${cx - 18} ${cy - 18} ${cx - 6} ${cy - 10}" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M${cx + 8} ${cy - 10} Q${cx + 20} ${cy - 18} ${cx + 34} ${cy - 10}" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>`;
  h += eye(cx - 20, cy + 10, o.eye || '#3d6ea8', -4) + eye(cx + 20, cy + 10, o.eye || '#3d6ea8', 4);
  h += `<path d="M${cx + 1} ${cy + 18} Q${cx - 2} ${cy + 30} ${cx + 4} ${cy + 32}" fill="none" stroke="${shade}" stroke-width="2"/>`;
  h += `<path d="M${cx - 7} ${cy + 44} H${cx + 9}" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>`;
  h += `<ellipse cx="${cx - 32}" cy="${cy + 28}" rx="8" ry="4" fill="#ef9a9a" opacity=".4"/>
    <ellipse cx="${cx + 32}" cy="${cy + 28}" rx="8" ry="4" fill="#ef9a9a" opacity=".4"/>`;
  h += hairFront(cx, cy, o);
  if (o.circlet) {
    h += `<path d="M${cx - 46} ${cy - 18} Q${cx} ${cy - 36} ${cx + 46} ${cy - 18}" fill="none" stroke="${o.circlet}" stroke-width="5"/>
      <circle cx="${cx}" cy="${cy - 30}" r="5.5" fill="${o.trim || '#f2c14e'}" stroke="${INK}" stroke-width="1.6"/>`;
  }
  if (o.mask) {
    h += `<path d="M${cx - 40} ${cy + 28} Q${cx} ${cy + 48} ${cx + 40} ${cy + 28} L${cx + 34} ${cy + 58} Q${cx} ${cy + 70} ${cx - 34} ${cy + 58} Z" fill="${o.mask}" stroke="${INK}" stroke-width="2.2"/>`;
  }
  return h;
}

function body(cx, o) {
  const cloth = o.cloth || '#3d4f78';
  const trim = o.trim || '#f2c14e';
  const dark = o.clothDark || '#00000044';
  let b = '';
  if (o.cape) {
    b += `<path d="M${cx - 28} 118 Q${cx - 150} 128 ${cx - 128} 168 L${cx - 24} 156 Z" fill="${o.cape}" stroke="${INK}" stroke-width="2.6"/>
      <path d="M${cx + 28} 118 Q${cx + 150} 128 ${cx + 132} 168 L${cx + 28} 156 Z" fill="${o.cape}" stroke="${INK}" stroke-width="2.6"/>
      <path d="M${cx - 110} 140 Q${cx - 70} 150 ${cx - 40} 142" fill="none" stroke="#ffffff33" stroke-width="4"/>`;
  }
  b += `<path d="M${cx - 16} 112 L${cx + 16} 112 L${cx + 14} 132 L${cx - 14} 132 Z" fill="${o.skin || '#f3c7a6'}" stroke="${INK}" stroke-width="2.2"/>`;
  b += `<path d="M${cx - 108} 168 L${cx - 78} 124 Q${cx} 104 ${cx + 78} 124 L${cx + 108} 168 Z" fill="${cloth}" stroke="${INK}" stroke-width="2.8"/>`;
  b += `<path d="M${cx - 70} 136 Q${cx} 156 ${cx + 70} 136" fill="none" stroke="${dark}" stroke-width="10" opacity=".35"/>`;
  b += `<path d="M${cx - 26} 122 L${cx} 142 L${cx + 26} 122" fill="${trim}" stroke="${INK}" stroke-width="1.8"/>`;
  if (o.armor) {
    b += `<path d="M${cx - 92} 128 L${cx - 68} 112 L${cx - 46} 130 L${cx - 70} 160 Z" fill="${o.armor}" stroke="${INK}" stroke-width="2.4"/>
      <path d="M${cx + 92} 128 L${cx + 68} 112 L${cx + 46} 130 L${cx + 70} 160 Z" fill="${o.armor}" stroke="${INK}" stroke-width="2.4"/>
      <path d="M${cx - 40} 128 L${cx + 40} 128 L${cx + 34} 168 L${cx - 34} 168 Z" fill="${o.armor}" stroke="${INK}" stroke-width="2.4"/>
      <path d="M${cx - 28} 138 L${cx + 22} 138" stroke="#ffffff88" stroke-width="3.4"/>
      <path d="M${cx - 18} 150 L${cx + 18} 150" stroke="${trim}" stroke-width="3"/>
      <circle cx="${cx}" cy="148" r="6" fill="${trim}" stroke="${INK}" stroke-width="1.6"/>
      <circle cx="${cx - 74}" cy="132" r="3" fill="#ffffff88"/>
      <circle cx="${cx + 74}" cy="132" r="3" fill="#ffffff88"/>`;
  }
  return b;
}

function sword(x, y, rot, color) {
  return `<g transform="translate(${x} ${y}) rotate(${rot})">
    <path d="M-6 -86 L0 -108 L6 -86 L6 6 L-6 6 Z" fill="${color}" stroke="${INK}" stroke-width="2.2"/>
    <path d="M-1.5 -84 L-1.5 2" stroke="#ffffffcc" stroke-width="2"/>
    <path d="M-18 4 H18 V14 H-18 Z" fill="#e0c06a" stroke="${INK}" stroke-width="2"/>
    <rect x="-4.5" y="14" width="9" height="26" rx="2" fill="#6a4328" stroke="${INK}" stroke-width="2"/>
    <circle cx="0" cy="42" r="4" fill="#e0c06a" stroke="${INK}" stroke-width="1.5"/>
  </g>`;
}

function staff(x, y, orb) {
  return `<g transform="translate(${x} ${y})">
    <rect x="-4.5" y="-92" width="9" height="140" rx="3" fill="#7a5230" stroke="${INK}" stroke-width="2.2"/>
    <path d="M-1.5 -78 L-1.5 24" stroke="#d2a36e" stroke-width="2"/>
    <circle cx="0" cy="-106" r="18" fill="${orb}" stroke="${INK}" stroke-width="2.4"/>
    <circle cx="-6" cy="-112" r="5" fill="#fff" opacity=".85"/>
    <path d="M-16 -106 Q0 -124 16 -106" fill="none" stroke="#ffffff66" stroke-width="3"/>
  </g>`;
}

function shield(x, y, color) {
  return `<path d="M${x} ${y - 48} L${x + 36} ${y - 28} L${x + 30} ${y + 26} L${x} ${y + 48} L${x - 30} ${y + 26} L${x - 36} ${y - 28} Z" fill="${color}" stroke="${INK}" stroke-width="2.6"/>
    <path d="M${x} ${y - 28} L${x} ${y + 28}" stroke="#f2c14e" stroke-width="4"/>
    <path d="M${x - 18} ${y - 12} Q${x} ${y - 24} ${x + 16} ${y - 14}" fill="none" stroke="#ffffff88" stroke-width="3.2"/>
    <circle cx="${x}" cy="${y}" r="7" fill="#f2c14e" stroke="${INK}" stroke-width="1.6"/>`;
}

const HERO = {
  jaden: { skin: '#f3c7a4', skinShadow: '#e0a888', hair: '#6a3b22', hairHi: '#d4a06a', eye: '#d4923a', hairStyle: 'spiky' },
  sonya: { skin: '#f6d2b8', skinShadow: '#e4b49a', hair: '#6d4aa8', hairHi: '#c4a6ee', eye: '#3d78c8', hairStyle: 'long' },
  reno: { skin: '#efc2a0', skinShadow: '#d7a888', hair: '#1c1a22', hairHi: '#6a6578', eye: '#3a3148', hairStyle: 'short' },
};

function heroArt(who, stage) {
  const o = Object.assign({}, HERO[who]);
  let bg = '', gear = '', weapon = '';
  if (who === 'jaden') {
    if (stage === 1) {
      bg = sky('#f2b45e', '#79b4e4', ground('#5e8f42') + '<circle cx="300" cy="30" r="20" fill="#ffe7a0"/><path d="M18 128 L62 78 L108 128 Z" fill="#e4d2b0" stroke="#1a1220" stroke-width="2.4"/><rect x="54" y="98" width="14" height="22" fill="#6aa0d8"/>');
      gear = body(168, { cloth: '#8a5a32', clothDark: '#5a3418', trim: '#e7c27a', skin: o.skin });
      weapon = sword(292, 150, 18, '#eef3fa');
    } else if (stage === 2) {
      bg = sky('#8eb7e6', '#f4f7fb', ground('#c5d0c0') + '<path d="M22 126 L48 58 L74 126 Z" fill="#f4efe4" stroke="#1a1220" stroke-width="2.4"/><path d="M300 126 L322 70 L344 126 Z" fill="#efe6d2" stroke="#1a1220" stroke-width="2.4"/>');
      gear = body(168, { cloth: '#d9e4f2', trim: '#f2c14e', armor: '#c9d6e8', cape: '#2f5f9a', skin: o.skin });
      weapon = sword(292, 146, 12, '#f7fbff') + shield(78, 118, '#3d6ea8');
      o.circlet = '#d5deea';
      o.trim = '#f2c14e';
    } else {
      bg = sky('#f7d27a', '#f08a4a', rays('#fff6d0') + '<circle cx="180" cy="28" r="26" fill="#fff4cc"/>' + ground('#e8d39a'));
      gear = body(168, { cloth: '#fff6de', trim: '#f2c14e', armor: '#f0d48a', cape: '#f7f1e4', skin: o.skin });
      weapon = sword(298, 142, 8, '#fff4c8');
      o.circlet = '#f0d48a';
      o.trim = '#fff6d0';
    }
  } else if (who === 'sonya') {
    if (stage === 1) {
      bg = sky('#2c2148', '#8a68b0', '<rect x="14" y="16" width="34" height="140" fill="#543872"/><rect x="312" y="16" width="34" height="140" fill="#543872"/><rect x="22" y="36" width="18" height="8" fill="#d7c4ff"/><rect x="320" y="58" width="18" height="8" fill="#d7c4ff"/><circle cx="300" cy="28" r="7" fill="#ffd27a"/>');
      gear = body(168, { cloth: '#3d5f9a', trim: '#d7c4ff', skin: o.skin });
      weapon = `<rect x="268" y="96" width="58" height="70" rx="4" fill="#f3e6c4" stroke="${INK}" stroke-width="2.4"/><path d="M278 116 H314 M278 132 H308 M278 146 H300" stroke="#6d4aa8" stroke-width="3"/>`;
    } else if (stage === 2) {
      bg = sky('#6ea0d8', '#d7e6c8', ground('#5d8a62') + '<circle cx="52" cy="34" r="14" fill="#fff6d0"/>');
      gear = body(168, { cloth: '#4d3d78', trim: '#c9b6ff', cape: '#2c2448', skin: o.skin });
      weapon = staff(298, 158, '#7ad0ff');
    } else {
      bg = sky('#161238', '#6a4aa8', rays('#efe7ff') + '<circle cx="54" cy="30" r="2.4" fill="#fff"/><circle cx="300" cy="24" r="2" fill="#fff"/><circle cx="250" cy="52" r="2.2" fill="#ffe9a8"/><circle cx="180" cy="26" r="22" fill="#efe7ff" opacity=".4"/>');
      gear = body(168, { cloth: '#2a2158', trim: '#f2c14e', cape: '#8d78d8', skin: o.skin });
      weapon = staff(78, 158, '#f0d48a') + '<circle cx="292" cy="52" r="16" fill="#9ad7ff" stroke="#1a1220" stroke-width="2.2"/><circle cx="308" cy="90" r="10" fill="#f0d48a" stroke="#1a1220" stroke-width="2"/>';
      o.circlet = '#c9b6ff';
    }
  } else {
    if (stage === 1) {
      bg = sky('#17233e', '#4d6288', '<circle cx="300" cy="28" r="16" fill="#f4f0d8"/>' + ground('#1c2436') + '<path d="M0 124 L46 96 L92 124 L148 88 L210 124 L268 92 L360 124 L360 168 L0 168 Z" fill="#2c364c"/>');
      gear = body(168, { cloth: '#2a3144', trim: '#c45050', skin: o.skin });
      weapon = sword(294, 148, 28, '#eef3fa');
      o.mask = '#243044';
    } else if (stage === 2) {
      bg = sky('#101624', '#2c3550', ground('#141a28') + '<path d="M20 132 L20 62 L78 62 L78 132" fill="#232a3c" stroke="#1a1220" stroke-width="2.4"/><rect x="40" y="82" width="16" height="22" fill="#8aa0c8"/>');
      gear = body(168, { cloth: '#1c2233', trim: '#8aa0c8', armor: '#2c354c', cape: '#141820', skin: o.skin });
      weapon = sword(74, 148, -24, '#eef3fa') + sword(292, 142, 22, '#eef3fa');
      o.mask = '#1c2233';
    } else {
      bg = sky('#0c1220', '#3a4668', '<circle cx="300" cy="28" r="18" fill="#f7f1d4"/><ellipse cx="180" cy="150" rx="150" ry="20" fill="#dfe7f5" opacity=".25"/>');
      gear = body(168, { cloth: '#171c2c', trim: '#d7deee', cape: '#0c1018', skin: o.skin });
      weapon = sword(298, 138, 10, '#f7fbff');
    }
  }
  return svgWrap(bg + gear + face(168, 70, o) + weapon);
}

function bustCard(o) {
  return svgWrap((o.bg || '') + body(168, o) + face(168, 70, o) + (o.weapon || ''));
}

function fullArt(bg, drawing) {
  return svgWrap(bg + drawing);
}

function wideArt(bg, drawing) {
  return svgWrap(bg + `<g transform="translate(-36 4) scale(0.92)">${drawing}</g>`);
}

function person(bg, extra) {
  return bustCard(Object.assign({ bg: bg, skin: '#f3c7a6', skinShadow: '#e0a888' }, extra));
}

const ART = {};
ART.pal1 = heroArt('jaden', 1);
ART.pal2 = heroArt('jaden', 2);
ART.pal3 = heroArt('jaden', 3);
ART.mag1 = heroArt('sonya', 1);
ART.mag2 = heroArt('sonya', 2);
ART.mag3 = heroArt('sonya', 3);
ART.shi1 = heroArt('reno', 1);
ART.shi2 = heroArt('reno', 2);
ART.shi3 = heroArt('reno', 3);

const field = sky('#86c0ee', '#d5efae', ground('#5e9444') + '<circle cx="306" cy="28" r="16" fill="#ffe7a0"/>');
const night = sky('#17233e', '#3d5278', '<circle cx="304" cy="28" r="15" fill="#f3efd2"/>' + ground('#1a2233'));
const firebg = sky('#4a1d18', '#d06a32', ground('#6a2a1c') + rays('#ffb24a'));
const holy = sky('#f3e2a8', '#f7f4ea', '<circle cx="180" cy="30" r="24" fill="#fff6d0"/>' + ground('#efe2b8'));
const cave = sky('#2a2438', '#4a3d58', ground('#241e30'));
const swamp = sky('#345744', '#8fbc78', ground('#2c4a30'));
const magebg = sky('#241c48', '#6a58a8', ground('#1c1638'));

ART.rat = wideArt(cave, `<ellipse cx="196" cy="108" rx="96" ry="48" fill="#8a6a58" stroke="${INK}" stroke-width="2.6"/><ellipse cx="176" cy="96" rx="36" ry="16" fill="#b08a74" opacity=".75"/><circle cx="278" cy="84" r="38" fill="#9a7864" stroke="${INK}" stroke-width="2.6"/><ellipse cx="292" cy="70" rx="12" ry="18" fill="#d2b09a" stroke="${INK}" stroke-width="2"/><circle cx="292" cy="80" r="7" fill="#f2c14e" stroke="${INK}" stroke-width="1.4"/><circle cx="294" cy="80" r="3" fill="#1a1220"/><path d="M310 96 L352 84" stroke="${INK}" stroke-width="2.4"/><path d="M318 102 L354 104" stroke="${INK}" stroke-width="2"/><path d="M112 118 Q64 72 42 118" fill="none" stroke="#8a6a58" stroke-width="11" stroke-linecap="round"/><ellipse cx="156" cy="140" rx="16" ry="9" fill="#6a4e40" stroke="${INK}" stroke-width="2"/>`);
ART.torch = person(night, { hair: '#3a2a22', hairHi: '#8a6248', eye: '#6a4a28', hairStyle: 'short', cloth: '#6a4a32', weapon: '<rect x="286" y="70" width="10" height="84" rx="2" fill="#6a4328" stroke="#1a1220" stroke-width="2"/><ellipse cx="291" cy="56" rx="16" ry="24" fill="#ffb24a" stroke="#1a1220" stroke-width="2"/><ellipse cx="291" cy="52" rx="7" ry="12" fill="#fff1c4"/>' });
ART.squire = person(field, { hair: '#c4a06a', hairHi: '#efe0b8', eye: '#4a7aaa', hairStyle: 'short', cloth: '#7a8aaa', weapon: sword(294, 148, 18, '#eef3fa') });
ART.shield = person(field, { hair: '#2c241c', hairHi: '#6a5848', eye: '#3d6ea8', hairStyle: 'short', cloth: '#5a6a88', weapon: shield(292, 116, '#8aa0c0') });
ART.medic = person(holy, { hair: '#d8b48a', hairHi: '#f0dcc0', hairStyle: 'long', eye: '#3d8a6a', cloth: '#f4f0ea', trim: '#e07070', weapon: '<rect x="274" y="96" width="44" height="56" rx="6" fill="#fff" stroke="#1a1220" stroke-width="2.4"/><path d="M296 108 V140 M280 124 H312" stroke="#e07070" stroke-width="5"/>' });
ART.scout = person(field, { hair: '#5a3a22', hairHi: '#a87850', eye: '#3d6a48', hairStyle: 'short', cloth: '#3f6a48', weapon: '<path d="M274 156 Q304 92 334 56" fill="none" stroke="#6a4328" stroke-width="6"/><path d="M328 50 L348 74" stroke="#eef3fa" stroke-width="4"/>' });
ART.duelist = person(sky('#d7c4a0', '#f0e2c4', ground('#b08958')), { hair: '#2a221c', hairHi: '#6a5848', eye: '#8a3a3a', hairStyle: 'spiky', cloth: '#8a3030', weapon: sword(296, 142, 36, '#f7fbff') });
ART.knight = person(field, { hair: '#3a2a1c', hairHi: '#8a6848', eye: '#3d5a88', hairStyle: 'short', cloth: '#c5cedb', armor: '#d5deea', circlet: '#d5deea', weapon: sword(298, 140, 10, '#f7fbff') });
ART.warden = person(sky('#8aa0b8', '#d5dde6', '<rect x="18" y="42" width="78" height="110" fill="#8a9098" stroke="#1a1220" stroke-width="2.4"/><rect x="44" y="72" width="20" height="28" fill="#6aa0d8"/>'), { hair: '#2a3038', hairHi: '#6a7480', eye: '#4a6a88', hairStyle: 'short', cloth: '#6a7888', armor: '#9aa8b8', weapon: shield(78, 118, '#6a7888') });
ART.pyro = person(firebg, { hair: '#c45028', hairHi: '#ffb24a', eye: '#e07030', hairStyle: 'spiky', cloth: '#8a3020', weapon: '<circle cx="298" cy="68" r="24" fill="#ffb24a" stroke="#1a1220" stroke-width="2.4"/><circle cx="298" cy="68" r="10" fill="#fff1c4"/>' });
ART.mystic = person(magebg, { hair: '#2a2438', hairHi: '#6a6080', eye: '#8a78d8', hairStyle: 'long', cloth: '#3d3470', weapon: '<circle cx="298" cy="86" r="26" fill="#b9a6ff" stroke="#1a1220" stroke-width="2.4"/><circle cx="290" cy="78" r="6" fill="#fff"/>' });
ART.captain = person(field, { hair: '#4a3020', hairHi: '#8a6848', eye: '#3d5a78', hairStyle: 'short', cloth: '#3d4f78', armor: '#8a97ad', cape: '#8a3030', weapon: sword(300, 138, 8, '#f7fbff') });
ART.stoneguard = fullArt(sky('#8a9098', '#c5c0b4', ground('#6a7068')), `<rect x="108" y="22" width="144" height="132" rx="16" fill="#8d9094" stroke="${INK}" stroke-width="2.8"/><path d="M128 42 H232" stroke="#ffffff66" stroke-width="6"/><rect x="138" y="68" width="30" height="20" rx="4" fill="#f2c14e" stroke="${INK}" stroke-width="2"/><rect x="196" y="68" width="30" height="20" rx="4" fill="#f2c14e" stroke="${INK}" stroke-width="2"/><path d="M154 108 Q180 120 206 108" fill="none" stroke="${INK}" stroke-width="3"/><rect x="68" y="96" width="40" height="64" rx="8" fill="#7a7e84" stroke="${INK}" stroke-width="2.4"/><rect x="252" y="96" width="40" height="64" rx="8" fill="#7a7e84" stroke="${INK}" stroke-width="2.4"/>`);
ART.assassin = person(night, { hair: '#1c1a22', eye: '#6a3040', hairStyle: 'hood', hood: '#241c28', cloth: '#2a2230', mask: '#1c1824', weapon: sword(296, 144, 26, '#eef3fa') });
ART.wyrmrider = wideArt(sky('#7eb0d8', '#e7c27a', ground('#6a8a48')), `<ellipse cx="176" cy="118" rx="112" ry="36" fill="#3f7a48" stroke="${INK}" stroke-width="2.6"/><path d="M268 104 Q314 58 352 82" fill="none" stroke="#3f7a48" stroke-width="16" stroke-linecap="round"/><circle cx="340" cy="78" r="9" fill="#f2c14e" stroke="${INK}" stroke-width="1.6"/>` + face(156, 54, { hair: '#3a2a1c', hairHi: '#8a6848', eye: '#3d6a48', hairStyle: 'short', skin: '#f3c7a6' }));
ART.dragonk = person(firebg, { hair: '#2a221c', eye: '#c45028', hairStyle: 'short', cloth: '#6a3030', armor: '#8a4030', circlet: '#8a4030', weapon: sword(300, 138, 8, '#f0d48a') });
ART.archmage = person(magebg, { hair: '#e8e0d0', hairHi: '#fff', hairStyle: 'long', eye: '#4a6aaa', cloth: '#3a2f78', weapon: staff(300, 158, '#9ad7ff') });
ART.phoenix = fullArt(sky('#f0a04a', '#f7d27a', '<circle cx="180" cy="64" r="46" fill="#fff1c4" opacity=".4"/>'), `<path d="M180 18 C122 64 86 112 124 158 C156 126 204 126 236 158 C274 112 238 64 180 18 Z" fill="#f08a32" stroke="${INK}" stroke-width="2.6"/><path d="M150 62 Q180 40 210 62" fill="none" stroke="#fff1c4" stroke-width="5"/><path d="M124 114 C64 92 52 142 108 150" fill="#ffd27a" stroke="${INK}" stroke-width="2.4"/><path d="M236 114 C296 92 308 142 252 150" fill="#ffd27a" stroke="${INK}" stroke-width="2.4"/><circle cx="168" cy="86" r="5" fill="#1a1220"/><circle cx="192" cy="86" r="5" fill="#1a1220"/><circle cx="169" cy="84" r="1.6" fill="#fff"/>`);
ART.colossus = fullArt(sky('#8eb7e6', '#d7e4c8', ground('#7a8a62')), `<rect x="116" y="12" width="128" height="68" rx="12" fill="#d9c7a4" stroke="${INK}" stroke-width="2.6"/><rect x="94" y="76" width="172" height="84" rx="10" fill="#cbb892" stroke="${INK}" stroke-width="2.6"/><rect x="140" y="36" width="22" height="14" rx="3" fill="#3d6ea8"/><rect x="198" y="36" width="22" height="14" rx="3" fill="#3d6ea8"/><path d="M150 62 Q180 74 210 62" fill="none" stroke="${INK}" stroke-width="2.6"/>`);

function motif(bg, drawing) { return fullArt(bg, drawing); }
ART.heal = motif(holy, rays('#fff6d0') + `<rect x="140" y="34" width="80" height="112" rx="20" fill="#e07090" stroke="${INK}" stroke-width="2.6"/><rect x="158" y="16" width="44" height="26" rx="5" fill="#f4efe4" stroke="${INK}" stroke-width="2.4"/><path d="M158 72 H212" stroke="#fff" stroke-width="6" opacity=".7"/>`);
ART.study = motif(magebg, `<rect x="78" y="28" width="204" height="118" rx="8" fill="#f3e6c4" stroke="${INK}" stroke-width="2.6"/><path d="M180 28 V146" stroke="${INK}" stroke-width="2.6"/><path d="M98 56 H160 M200 56 H262 M98 82 H160 M200 82 H250 M98 108 H150" stroke="#6d4aa8" stroke-width="4"/>`);
ART.barrier = motif(holy, rays('#fff6d0') + `<circle cx="180" cy="84" r="64" fill="none" stroke="#f2c14e" stroke-width="10"/><circle cx="180" cy="84" r="42" fill="#fff6d0" opacity=".55" stroke="${INK}" stroke-width="2.4"/>`);
ART.bolt = motif(sky('#17233e', '#4d6288'), `<path d="M206 6 L128 86 H176 L150 162 L246 70 H188 Z" fill="#ffe08a" stroke="${INK}" stroke-width="2.6"/><path d="M186 24 L160 70" stroke="#fff" stroke-width="4"/>`);
ART.shackle = motif(cave, `<rect x="48" y="68" width="104" height="38" rx="19" fill="none" stroke="#d5dbe6" stroke-width="10"/><rect x="208" y="68" width="104" height="38" rx="19" fill="none" stroke="#d5dbe6" stroke-width="10"/><path d="M152 87 H208" stroke="#d5dbe6" stroke-width="10"/>`);
ART.cry = motif(field, `<path d="M104 52 H150 L214 22 V148 L150 118 H104 Z" fill="#f0d48a" stroke="${INK}" stroke-width="2.6"/><path d="M232 56 Q278 84 232 116" fill="none" stroke="#fff6d0" stroke-width="7"/>`);
ART.rewind = motif(magebg, `<circle cx="180" cy="84" r="56" fill="#f4efe4" stroke="${INK}" stroke-width="2.6"/><path d="M180 84 V48 M180 84 L214 100" stroke="${INK}" stroke-width="5"/><path d="M128 42 A56 56 0 1 0 142 132" fill="none" stroke="#9ad7ff" stroke-width="8"/>`);
ART.recall = motif(cave, `<circle cx="180" cy="84" r="52" fill="#6a58a8" stroke="${INK}" stroke-width="2.6"/><path d="M180 50 V106 M158 76 L180 50 L202 76" fill="none" stroke="#f4efe4" stroke-width="6"/>`);
ART.bigheal = motif(holy, `<path d="M180 150 C116 110 108 60 148 46 C170 38 180 60 180 60 C180 60 190 38 212 46 C252 60 244 110 180 150 Z" fill="#e07090" stroke="${INK}" stroke-width="2.6"/><path d="M150 70 Q168 62 176 78" fill="none" stroke="#fff" stroke-width="4"/>`);
ART.reinforce = motif(field, `<rect x="62" y="40" width="88" height="104" rx="5" fill="#f4efe4" stroke="${INK}" stroke-width="2.4"/><rect x="136" y="24" width="88" height="104" rx="5" fill="#efe6d2" stroke="${INK}" stroke-width="2.4"/><rect x="210" y="46" width="88" height="104" rx="5" fill="#f7f1df" stroke="${INK}" stroke-width="2.4"/>`);
ART.smite = motif(sky('#2a1840', '#8a4030'), `<circle cx="196" cy="42" r="30" fill="#ffb24a" stroke="${INK}" stroke-width="2.4"/><path d="M196 74 L174 162" stroke="#ffe08a" stroke-width="10"/><path d="M28 150 L332 150" stroke="#6a2a1c" stroke-width="12"/>`);
ART.sword = motif(cave, sword(180, 148, 0, '#f7fbff'));
ART.tshield = motif(field, shield(180, 86, '#9aabbf'));
ART.cloak = motif(night, `<path d="M104 22 Q180 2 256 22 L284 160 H76 Z" fill="#2a3148" stroke="${INK}" stroke-width="2.6"/><path d="M180 34 V150" stroke="#8aa0c8" stroke-width="4"/><path d="M136 42 Q180 24 224 42" fill="none" stroke="#ffffff55" stroke-width="4"/>`);
ART.flame = motif(firebg, sword(180, 154, 0, '#ffb24a') + '<circle cx="180" cy="28" r="18" fill="#ffe08a" stroke="#1a1220" stroke-width="2"/>');
ART.amulet = motif(cave, `<path d="M124 22 Q180 2 236 22" fill="none" stroke="#f2c14e" stroke-width="6"/><circle cx="180" cy="96" r="44" fill="#8a2030" stroke="${INK}" stroke-width="2.6"/><circle cx="180" cy="96" r="16" fill="#f0d48a"/><circle cx="172" cy="88" r="5" fill="#fff"/>`);
ART.charm = motif(field, `<circle cx="180" cy="84" r="48" fill="#7dcea0" stroke="${INK}" stroke-width="2.6"/><path d="M180 50 V118 M146 84 H214" stroke="#f4efe4" stroke-width="8"/>`);

function goblin(bg, extra) {
  return fullArt(bg, `<ellipse cx="176" cy="118" rx="72" ry="50" fill="#6aaa48" stroke="${INK}" stroke-width="2.6"/><path d="M128 46 L102 8 L150 38 Z" fill="#7cbc52" stroke="${INK}" stroke-width="2.2"/><path d="M224 46 L254 6 L202 38 Z" fill="#7cbc52" stroke="${INK}" stroke-width="2.2"/><path d="M124 78 Q118 28 176 22 Q234 28 228 80 Q214 118 176 124 Q138 118 124 78 Z" fill="#7cbc52" stroke="${INK}" stroke-width="2.6"/>${eye(156, 72, '#f2c14e', -6)}${eye(196, 72, '#f2c14e', 6)}<path d="M160 98 Q176 110 196 96" fill="none" stroke="${INK}" stroke-width="2.6"/>${extra || ''}`);
}
ART.x_grunt = goblin(cave, sword(300, 148, 20, '#eef3fa'));
ART.x_slinger = goblin(night, '<path d="M286 150 Q314 92 340 60" fill="none" stroke="#6a4328" stroke-width="6"/>');
ART.x_chief = goblin(firebg, '<path d="M140 28 L176 4 L212 28 Z" fill="#f2c14e" stroke="#1a1220" stroke-width="2.2"/>');
ART.x_skel = fullArt(cave, `<circle cx="176" cy="64" r="46" fill="#efe6d2" stroke="${INK}" stroke-width="2.6"/><rect x="136" y="102" width="80" height="60" rx="10" fill="#efe6d2" stroke="${INK}" stroke-width="2.6"/>${eye(158, 62, '#3a3028', -4)}${eye(194, 62, '#3a3028', 4)}<path d="M158 88 H194" stroke="#1a1220" stroke-width="3.4"/><path d="M148 122 H204 M148 140 H204" stroke="#c8bba4" stroke-width="4"/>`);
ART.x_archer = fullArt(night, `<circle cx="156" cy="64" r="42" fill="#efe6d2" stroke="${INK}" stroke-width="2.6"/><rect x="122" y="100" width="70" height="60" rx="10" fill="#efe6d2" stroke="${INK}" stroke-width="2.6"/>${eye(142, 62, '#3a3028', -4)}${eye(172, 62, '#3a3028', 4)}<path d="M228 158 Q268 90 304 52" fill="none" stroke="#6a4328" stroke-width="6"/>`);
ART.x_necro = person(cave, { skin: '#d8d0c4', hair: '#1c1a22', eye: '#7dcea0', hairStyle: 'hood', hood: '#2a2438', cloth: '#2a3140', weapon: staff(300, 158, '#7dcea0') });
ART.x_slime = fullArt(swamp, `<ellipse cx="180" cy="100" rx="112" ry="62" fill="#5dca6a" stroke="${INK}" stroke-width="2.6"/><ellipse cx="142" cy="74" rx="28" ry="16" fill="#d8ffd8" opacity=".8"/>${eye(154, 100, '#1b6a38', -4)}${eye(206, 100, '#1b6a38', 4)}`);
ART.x_cultist = person(firebg, { hair: '#2a1c18', eye: '#e07030', hairStyle: 'hood', hood: '#6a2418', cloth: '#6a2418', weapon: '<circle cx="298" cy="78" r="20" fill="#ffb24a" stroke="#1a1220" stroke-width="2.4"/>' });
ART.x_ogre = fullArt(cave, `<path d="M124 78 Q116 24 180 18 Q244 24 236 80 Q220 124 180 130 Q140 124 124 78 Z" fill="#c4a06a" stroke="${INK}" stroke-width="2.6"/><ellipse cx="180" cy="138" rx="86" ry="42" fill="#b08958" stroke="${INK}" stroke-width="2.6"/>${eye(156, 70, '#3a2a1c', -4)}${eye(204, 70, '#3a2a1c', 4)}<path d="M156 102 Q180 118 208 98" fill="none" stroke="#1a1220" stroke-width="3.4"/>`);
ART.x_warlord = fullArt(firebg, `<path d="M112 70 Q104 16 164 12 Q224 16 216 74 Q200 116 164 122 Q128 116 112 70 Z" fill="#b08958" stroke="${INK}" stroke-width="2.6"/><ellipse cx="164" cy="136" rx="80" ry="40" fill="#8a4030" stroke="${INK}" stroke-width="2.6"/>${eye(142, 64, '#f2c14e', -4)}${eye(186, 64, '#f2c14e', 4)}` + sword(300, 140, 12, '#f7fbff'));
ART.x_lich = person(cave, { skin: '#d5d0c4', hair: '#efe6d2', eye: '#7dcea0', hairStyle: 'hood', hood: '#2a3148', cloth: '#2a3148', weapon: staff(300, 158, '#7dcea0') });
ART.x_whelp = wideArt(firebg, `<ellipse cx="164" cy="108" rx="104" ry="42" fill="#c45028" stroke="${INK}" stroke-width="2.6"/><circle cx="266" cy="74" r="36" fill="#d06438" stroke="${INK}" stroke-width="2.6"/><circle cx="278" cy="66" r="6" fill="#f2c14e" stroke="${INK}" stroke-width="1.4"/><path d="M108 94 Q54 46 40 98" fill="#e07040" stroke="${INK}" stroke-width="2.4"/>`);
ART.x_wolfpup = fullArt(sky('#8eb7e6', '#d7e4c8', ground('#c8d4e0')), `<ellipse cx="176" cy="108" rx="70" ry="36" fill="#8a8f98" stroke="${INK}" stroke-width="2.4"/><circle cx="236" cy="78" r="28" fill="#9aa0a8" stroke="${INK}" stroke-width="2.4"/>${eye(228, 74, '#f2c14e', -4)}${eye(248, 74, '#f2c14e', 4)}`);
ART.x_direwolf = fullArt(sky('#8eb7e6', '#d7e4c8', ground('#c8d4e0')), `<ellipse cx="168" cy="112" rx="86" ry="40" fill="#6a7078" stroke="${INK}" stroke-width="2.4"/><circle cx="246" cy="74" r="32" fill="#7a8088" stroke="${INK}" stroke-width="2.4"/>${eye(236, 70, '#f2c14e', -4)}${eye(258, 70, '#f2c14e', 4)}<path d="M250 92 L268 108" stroke="${INK}" stroke-width="2.4"/>`);
ART.x_kobold = fullArt(cave, `<ellipse cx="176" cy="112" rx="64" ry="40" fill="#c4843a" stroke="${INK}" stroke-width="2.4"/><circle cx="176" cy="70" r="34" fill="#d4944a" stroke="${INK}" stroke-width="2.4"/>${eye(164, 66, '#f2c14e', -4)}${eye(188, 66, '#f2c14e', 4)}`);
ART.x_miner = fullArt(cave, `<ellipse cx="176" cy="112" rx="64" ry="40" fill="#b87830" stroke="${INK}" stroke-width="2.4"/><circle cx="176" cy="70" r="34" fill="#d4944a" stroke="${INK}" stroke-width="2.4"/>${eye(164, 66, '#f2c14e', -4)}${eye(188, 66, '#f2c14e', 4)}<rect x="158" y="28" width="36" height="16" rx="4" fill="#6a4328" stroke="${INK}" stroke-width="2"/>`);
ART.x_spiderling = fullArt(night, `<ellipse cx="180" cy="96" rx="48" ry="36" fill="#6a3a88" stroke="${INK}" stroke-width="2.4"/>${eye(164, 92, '#7dcea0', -4)}${eye(196, 92, '#7dcea0', 4)}`);
ART.x_spider = fullArt(night, `<ellipse cx="180" cy="100" rx="70" ry="44" fill="#5a2a78" stroke="${INK}" stroke-width="2.4"/>${eye(160, 94, '#7dcea0', -4)}${eye(200, 94, '#7dcea0', 4)}<path d="M150 118 L128 148 M210 118 L232 148" stroke="${INK}" stroke-width="3"/>`);
ART.x_weaver = fullArt(night, `<ellipse cx="180" cy="100" rx="62" ry="40" fill="#6a4a28" stroke="${INK}" stroke-width="2.4"/>${eye(164, 94, '#f2c14e', -4)}${eye(196, 94, '#f2c14e', 4)}<path d="M80 40 Q180 20 280 50" fill="none" stroke="#f0d48a" stroke-width="3"/>`);
ART.x_thornling = fullArt(swamp, `<ellipse cx="180" cy="108" rx="54" ry="42" fill="#4a6a32" stroke="${INK}" stroke-width="2.4"/>${eye(164, 100, '#c9b6ff', -4)}${eye(196, 100, '#c9b6ff', 4)}<path d="M150 70 L140 40 M210 70 L222 38" stroke="#6a8a42" stroke-width="4"/>`);
ART.x_thornbeast = fullArt(swamp, `<ellipse cx="180" cy="112" rx="78" ry="48" fill="#3f5a28" stroke="${INK}" stroke-width="2.4"/>${eye(160, 96, '#f2c14e', -4)}${eye(200, 96, '#f2c14e', 4)}<path d="M120 70 L108 28 M240 70 L254 26" stroke="#6a8a42" stroke-width="5"/>`);
ART.x_owlcub = fullArt(night, `<ellipse cx="180" cy="112" rx="58" ry="40" fill="#8a6840" stroke="${INK}" stroke-width="2.4"/><circle cx="180" cy="70" r="36" fill="#a07848" stroke="${INK}" stroke-width="2.4"/>${eye(164, 68, '#f2c14e', -4)}${eye(196, 68, '#f2c14e', 4)}`);
ART.x_owlbear = fullArt(night, `<ellipse cx="180" cy="118" rx="78" ry="46" fill="#6a4a28" stroke="${INK}" stroke-width="2.4"/><circle cx="180" cy="68" r="40" fill="#8a6840" stroke="${INK}" stroke-width="2.4"/>${eye(162, 66, '#f2c14e', -4)}${eye(198, 66, '#f2c14e', 4)}`);
ART.x_wight = person(cave, { skin: '#c8c2b4', hair: '#2a3148', eye: '#7dcea0', hairStyle: 'hood', hood: '#2a3148', cloth: '#3a4158', weapon: sword(300, 148, 12, '#d5dbe6') });
ART.x_cryptwraith = fullArt(cave, `<path d="M180 28 C120 48 108 120 180 150 C252 120 240 48 180 28 Z" fill="#7dcea0" opacity=".7" stroke="${INK}" stroke-width="2.4"/>${eye(164, 78, '#eef4fb', -4)}${eye(196, 78, '#eef4fb', 4)}`);
ART.x_ghoul = person(cave, { skin: '#8a9a78', hair: '#3a4030', eye: '#f2c14e', hairStyle: 'short', cloth: '#3a4030' });
ART.x_ghoulking = person(cave, { skin: '#8a9a78', hair: '#d9d0c0', eye: '#c9b6ff', hairStyle: 'short', cloth: '#2a2438', weapon: staff(300, 158, '#c9b6ff') });
ART.x_firedrake = wideArt(firebg, `<ellipse cx="164" cy="108" rx="104" ry="42" fill="#c45028" stroke="${INK}" stroke-width="2.6"/><circle cx="266" cy="74" r="36" fill="#d06438" stroke="${INK}" stroke-width="2.6"/><circle cx="278" cy="66" r="6" fill="#f2c14e" stroke="${INK}" stroke-width="1.4"/><path d="M108 94 Q54 46 40 98" fill="#e07040" stroke="${INK}" stroke-width="2.4"/>`);
ART.x_scaleacolyte = person(firebg, { skin: '#c47858', hair: '#2a1c18', eye: '#f2c14e', hairStyle: 'hood', hood: '#8a2030', cloth: '#8a2030' });
ART.x_scaleknight = person(firebg, { skin: '#c47858', hair: '#2a1c18', eye: '#f2c14e', hairStyle: 'short', cloth: '#8a2030', weapon: shield(300, 110, '#c45028') });
ART.x_harpy = fullArt(night, `<ellipse cx="180" cy="108" rx="40" ry="36" fill="#6a5a48" stroke="${INK}" stroke-width="2.4"/><circle cx="180" cy="64" r="28" fill="#c4a888" stroke="${INK}" stroke-width="2.4"/>${eye(168, 62, '#f2c14e', -4)}${eye(192, 62, '#f2c14e', 4)}<path d="M140 90 Q80 70 70 120 M220 90 Q280 70 290 120" fill="#4a4038" stroke="${INK}" stroke-width="2.2"/>`);
ART.x_harpyqueen = fullArt(night, `<ellipse cx="180" cy="108" rx="42" ry="38" fill="#5a4a38" stroke="${INK}" stroke-width="2.4"/><circle cx="180" cy="62" r="30" fill="#c4a888" stroke="${INK}" stroke-width="2.4"/>${eye(168, 60, '#f2c14e', -4)}${eye(192, 60, '#f2c14e', 4)}<path d="M150 28 L180 8 L210 28 Z" fill="#f2c14e" stroke="${INK}" stroke-width="2"/>`);
ART.x_broodmother = fullArt(night, `<ellipse cx="180" cy="104" rx="86" ry="52" fill="#5a2a78" stroke="${INK}" stroke-width="2.6"/>${eye(156, 96, '#7dcea0', -4)}${eye(204, 96, '#7dcea0', 4)}<path d="M140 128 L112 156 M220 128 L248 156" stroke="${INK}" stroke-width="3.2"/>`);
ART.x_graveknight = person(cave, { skin: '#c8c2b4', hair: '#1c1a22', eye: '#7dcea0', hairStyle: 'hood', hood: '#1c2438', cloth: '#2a3148', weapon: sword(300, 148, 8, '#7dcea0') });
ART.x_wyvern = wideArt(sky('#4a5568', '#8a93a0'), `<ellipse cx="164" cy="108" rx="104" ry="42" fill="#6a7a48" stroke="${INK}" stroke-width="2.6"/><circle cx="266" cy="74" r="36" fill="#7a8a52" stroke="${INK}" stroke-width="2.6"/><circle cx="278" cy="66" r="6" fill="#f2c14e" stroke="${INK}" stroke-width="1.4"/><path d="M108 94 Q54 46 40 98" fill="#8a9a62" stroke="${INK}" stroke-width="2.4"/>`);
ART.x_elderdrake = wideArt(firebg, `<ellipse cx="154" cy="112" rx="116" ry="44" fill="#a83828" stroke="${INK}" stroke-width="2.4"/><circle cx="272" cy="68" r="38" fill="#c45028" stroke="${INK}" stroke-width="2.4"/><circle cx="286" cy="60" r="7" fill="#f2c14e"/><path d="M86 94 Q36 46 30 100" fill="#d06438" stroke="${INK}" stroke-width="2.2"/>`);

ART.pal_squire = person(holy, { hair: '#c4a06a', hairHi: '#efe0b8', eye: '#3d6ea8', hairStyle: 'short', cloth: '#f4f0ea', trim: '#f2c14e', weapon: shield(292, 116, '#f0d48a') });
ART.pal_cleric = person(holy, { hair: '#e8d2a8', hairHi: '#fff4dc', hairStyle: 'long', eye: '#3d8a6a', cloth: '#fffaf0', trim: '#f2c14e', weapon: staff(300, 158, '#ffe08a') });
ART.pal_templar = person(holy, { hair: '#3a2a1c', eye: '#3d6ea8', hairStyle: 'short', cloth: '#f7f1df', armor: '#f0d48a', circlet: '#f0d48a', weapon: sword(300, 138, 8, '#fff6de') });
ART.pal_bless = motif(holy, rays('#fff6d0') + `<circle cx="180" cy="84" r="52" fill="#fff6d0" stroke="${INK}" stroke-width="2.4"/><path d="M180 36 L192 74 H232 L200 98 L212 136 L180 112 L148 136 L160 98 L128 74 H168 Z" fill="#f2c14e" stroke="${INK}" stroke-width="2"/>`);
ART.pal_ward = motif(holy, shield(180, 86, '#f0d48a') + '<circle cx="180" cy="84" r="70" fill="none" stroke="#fff6d0" stroke-width="8"/>');
ART.pal_judge = motif(holy, `<path d="M180 14 V156" stroke="${INK}" stroke-width="6"/><path d="M84 54 H276" stroke="${INK}" stroke-width="6"/><path d="M84 54 L60 110 H108 Z" fill="#f0d48a" stroke="${INK}" stroke-width="2.4"/><path d="M276 54 L252 110 H300 Z" fill="#f0d48a" stroke="${INK}" stroke-width="2.4"/>`);
ART.pal_rally = motif(field, `<path d="M116 22 H248 L230 104 H134 Z" fill="#f4efe4" stroke="${INK}" stroke-width="2.4"/><path d="M180 104 V160" stroke="#6a4328" stroke-width="7"/><circle cx="180" cy="62" r="14" fill="#f2c14e" stroke="${INK}" stroke-width="1.6"/>`);
ART.pal_blade = motif(holy, sword(180, 154, 0, '#fff6de'));
ART.pal_aegis = motif(holy, shield(180, 86, '#f0d48a'));

ART.mag_imp = fullArt(firebg, `<path d="M136 72 Q130 24 180 20 Q230 24 224 74 Q210 112 180 118 Q150 112 136 72 Z" fill="#c45050" stroke="${INK}" stroke-width="2.6"/><ellipse cx="180" cy="130" rx="54" ry="34" fill="#a83838" stroke="${INK}" stroke-width="2.4"/>${eye(160, 68, '#f2c14e', -4)}${eye(200, 68, '#f2c14e', 4)}<path d="M146 38 L128 6 L166 32" fill="#c45050" stroke="${INK}" stroke-width="2"/><path d="M214 38 L236 4 L192 32" fill="#c45050" stroke="${INK}" stroke-width="2"/>`);
ART.mag_familiar = fullArt(night, `<ellipse cx="180" cy="114" rx="68" ry="40" fill="#2a2438" stroke="${INK}" stroke-width="2.4"/><circle cx="180" cy="70" r="42" fill="#2a2438" stroke="${INK}" stroke-width="2.4"/><path d="M146 42 L130 6 L168 36" fill="#2a2438" stroke="${INK}" stroke-width="2"/><path d="M214 42 L232 4 L192 36" fill="#2a2438" stroke="${INK}" stroke-width="2"/>${eye(162, 70, '#f2c14e', -4)}${eye(198, 70, '#f2c14e', 4)}`);
ART.mag_golem = fullArt(magebg, `<rect x="112" y="18" width="136" height="136" rx="14" fill="#8a7ab0" stroke="${INK}" stroke-width="2.6"/><path d="M138 70 H222 M148 102 H212" stroke="#f0d48a" stroke-width="5"/><rect x="142" y="46" width="20" height="12" fill="#9ad7ff"/><rect x="198" y="46" width="20" height="12" fill="#9ad7ff"/>`);
ART.mag_arcane = motif(magebg, `<circle cx="180" cy="84" r="26" fill="#9ad7ff" stroke="${INK}" stroke-width="2.4"/><path d="M36 84 H148 M212 84 H324" stroke="#9ad7ff" stroke-width="8"/>`);
ART.mag_fire = motif(firebg, `<circle cx="180" cy="90" r="56" fill="#ff8a32" stroke="${INK}" stroke-width="2.6"/><circle cx="180" cy="90" r="24" fill="#ffe08a"/><path d="M150 52 Q180 22 210 52" fill="#ffb24a" stroke="${INK}" stroke-width="2"/>`);
ART.mag_frost = motif(sky('#d7e7f7', '#8eb7e6'), `<path d="M180 8 V160 M98 40 L262 128 M262 40 L98 128" stroke="#e8f4ff" stroke-width="10"/><circle cx="180" cy="84" r="18" fill="#fff" stroke="${INK}" stroke-width="2.4"/>`);
ART.mag_insight = motif(magebg, `<circle cx="180" cy="84" r="56" fill="#9ad7ff" opacity=".4" stroke="${INK}" stroke-width="2.4"/><circle cx="180" cy="84" r="18" fill="#f4efe4" stroke="${INK}" stroke-width="2.2"/><circle cx="186" cy="80" r="6" fill="#3d6ea8"/>`);
ART.mag_time = motif(magebg, `<circle cx="180" cy="84" r="58" fill="none" stroke="#f0d48a" stroke-width="10"/><path d="M180 84 V44 M180 84 L214 102" stroke="#f4efe4" stroke-width="6"/>`);
ART.mag_staff = motif(magebg, staff(180, 164, '#9ad7ff'));
ART.mag_orb = motif(firebg, `<circle cx="180" cy="84" r="52" fill="#ff8a32" stroke="${INK}" stroke-width="2.6"/><circle cx="164" cy="68" r="12" fill="#ffe08a"/>`);

ART.shi_scout = person(night, { hair: '#1c1a22', hairHi: '#5a5568', eye: '#3a3148', hairStyle: 'short', cloth: '#2a3144', mask: '#1c2233', weapon: sword(294, 144, 20, '#eef3fa') });
ART.shi_kunoichi = person(night, { hair: '#3a2030', hairHi: '#8a5068', hairStyle: 'long', eye: '#8a3a58', cloth: '#4a2438', weapon: sword(298, 142, 30, '#f7fbff') });
ART.shi_smoke = person(night, { hair: '#2a2430', eye: '#6a7888', hairStyle: 'short', cloth: '#3a4258', weapon: '<circle cx="286" cy="108" r="18" fill="#c5cedb" stroke="#1a1220" stroke-width="2.2"/><circle cx="316" cy="82" r="13" fill="#e6edf7" opacity=".85"/>' });
ART.shi_master = person(night, { hair: '#d8d0c4', hairHi: '#fff', eye: '#3a3148', hairStyle: 'short', cloth: '#2a3144', weapon: sword(74, 148, -18, '#f7fbff') + sword(292, 138, 14, '#f7fbff') });
ART.shi_silent = motif(night, sword(198, 146, 28, '#f7fbff'));
ART.shi_vanish = motif(night, `<ellipse cx="180" cy="136" rx="120" ry="24" fill="#dfe7f5" opacity=".38"/><circle cx="180" cy="76" r="36" fill="#dfe7f5" opacity=".28"/>`);
ART.shi_flurry = motif(night, `<path d="M68 40 L106 78 L68 116 L106 78 Z" fill="#d5dbe6" stroke="${INK}" stroke-width="2"/><path d="M154 22 L192 60 L154 98 L192 60 Z" fill="#eef3fa" stroke="${INK}" stroke-width="2"/><path d="M230 70 L268 108 L230 146 L268 108 Z" fill="#d5dbe6" stroke="${INK}" stroke-width="2"/>`);
ART.shi_ambush = motif(night, `<path d="M20 146 Q180 28 340 146" fill="#1c2233" stroke="${INK}" stroke-width="2.4"/>` + sword(246, 118, 32, '#f7fbff'));
ART.shi_katana = motif(night, sword(180, 158, 14, '#f7fbff'));
ART.shi_kunai = motif(night, `<path d="M180 12 L204 98 L180 134 L156 98 Z" fill="#e8eef6" stroke="${INK}" stroke-width="2.4"/><rect x="172" y="132" width="16" height="30" rx="2" fill="#6a4328" stroke="${INK}" stroke-width="2"/>`);

ART.b1_cub = fullArt(cave, `<path d="M132 80 Q126 28 180 24 Q234 28 228 82 Q214 118 180 124 Q146 118 132 80 Z" fill="#c4a06a" stroke="${INK}" stroke-width="2.6"/><ellipse cx="180" cy="136" rx="64" ry="34" fill="#b08958" stroke="${INK}" stroke-width="2.4"/>${eye(160, 74, '#3a2a1c', -4)}${eye(200, 74, '#3a2a1c', 4)}`);
ART.b1_brute = fullArt(cave, `<path d="M118 70 Q110 16 172 12 Q234 16 226 74 Q208 118 172 124 Q136 118 118 70 Z" fill="#b08958" stroke="${INK}" stroke-width="2.6"/><ellipse cx="172" cy="136" rx="86" ry="40" fill="#8a6840" stroke="${INK}" stroke-width="2.4"/>${eye(150, 66, '#3a2a1c', -4)}${eye(194, 66, '#3a2a1c', 4)}<path d="M246 148 L304 78" stroke="#8a6840" stroke-width="16" stroke-linecap="round"/>`);
ART.b1_shaman = person(swamp, { skin: '#c4a06a', hair: '#5a4030', hairStyle: 'long', eye: '#3d6a48', cloth: '#3f6a48', weapon: staff(300, 158, '#7dcea0') });
ART.b1_king = fullArt(firebg, `<path d="M112 66 Q104 12 164 8 Q224 12 216 70 Q198 114 164 120 Q130 114 112 66 Z" fill="#a87848" stroke="${INK}" stroke-width="2.6"/><ellipse cx="164" cy="136" rx="88" ry="42" fill="#8a4030" stroke="${INK}" stroke-width="2.4"/>${eye(142, 60, '#f2c14e', -4)}${eye(186, 60, '#f2c14e', 4)}<path d="M124 20 L164 0 L204 20 Z" fill="#f2c14e" stroke="#1a1220" stroke-width="2.2"/>` + sword(304, 138, 10, '#f7fbff'));
ART.b1_boulder = motif(cave, `<circle cx="196" cy="84" r="56" fill="#8a8074" stroke="${INK}" stroke-width="2.6"/><path d="M162 60 Q196 42 228 64" fill="none" stroke="#c5b8a4" stroke-width="6"/><path d="M40 142 Q96 118 136 142" fill="none" stroke="#c5b8a4" stroke-width="7"/>`);
ART.b2_sprite = fullArt(swamp, `<ellipse cx="180" cy="108" rx="24" ry="36" fill="#f6d2b8" stroke="${INK}" stroke-width="2.2"/><circle cx="180" cy="60" r="30" fill="#f6d2b8" stroke="${INK}" stroke-width="2.2"/>${eye(168, 60, '#3d8a6a', -3)}${eye(192, 60, '#3d8a6a', 3)}<path d="M158 88 Q100 58 126 128" fill="#d8f0c8" stroke="${INK}" stroke-width="2"/><path d="M202 88 Q260 58 234 128" fill="#d8f0c8" stroke="${INK}" stroke-width="2"/>`);
ART.b2_wolf = wideArt(night, `<ellipse cx="164" cy="108" rx="108" ry="42" fill="#6a7388" stroke="${INK}" stroke-width="2.6"/><circle cx="266" cy="74" r="36" fill="#7a8498" stroke="${INK}" stroke-width="2.4"/><path d="M244 46 L230 12 L266 40" fill="#7a8498" stroke="${INK}" stroke-width="2"/><circle cx="276" cy="70" r="6" fill="#f2c14e"/><path d="M132 88 Q180 70 208 92" fill="none" stroke="#4a5568" stroke-width="4"/>`);
ART.b2_treant = fullArt(swamp, `<rect x="142" y="78" width="76" height="84" fill="#6a4328" stroke="${INK}" stroke-width="2.4"/><circle cx="180" cy="56" r="56" fill="#3f7a38" stroke="${INK}" stroke-width="2.6"/>${eye(160, 56, '#f2c14e', -4)}${eye(200, 56, '#f2c14e', 4)}`);
ART.b2_witch = person(swamp, { hair: '#3d6a48', hairHi: '#7dcea0', hairStyle: 'long', eye: '#c9b6ff', cloth: '#2f5a40', weapon: staff(300, 158, '#c9b6ff') });
ART.b2_entangle = motif(swamp, `<path d="M58 162 C82 86 66 42 122 30 C96 90 148 112 122 162" fill="none" stroke="#3f7a38" stroke-width="12"/><path d="M252 162 C224 90 280 56 256 22 C308 68 282 112 316 162" fill="none" stroke="#2f6a34" stroke-width="12"/>`);
ART.b2_bloom = motif(swamp, `<circle cx="180" cy="84" r="20" fill="#f2c14e" stroke="${INK}" stroke-width="2.2"/><circle cx="180" cy="44" r="18" fill="#f4a0b8" stroke="${INK}" stroke-width="2"/><circle cx="218" cy="84" r="18" fill="#f4a0b8" stroke="${INK}" stroke-width="2"/><circle cx="180" cy="124" r="18" fill="#f4a0b8" stroke="${INK}" stroke-width="2"/><circle cx="142" cy="84" r="18" fill="#f4a0b8" stroke="${INK}" stroke-width="2"/>`);
ART.b3_wraith = fullArt(cave, `<path d="M104 40 Q180 2 256 40 L242 158 Q180 126 118 158 Z" fill="#d5deea" opacity=".92" stroke="${INK}" stroke-width="2.4"/>${eye(158, 74, '#7dcea0', -4)}${eye(202, 74, '#7dcea0', 4)}`);
ART.b3_dknight = person(cave, { skin: '#d5d0c4', hair: '#1c1a22', eye: '#7dcea0', hairStyle: 'short', cloth: '#2a3140', armor: '#4a5568', circlet: '#4a5568', weapon: sword(300, 138, 10, '#eef3fa') });
ART.b3_bonedragon = wideArt(cave, `<ellipse cx="160" cy="108" rx="112" ry="36" fill="#efe6d2" stroke="${INK}" stroke-width="2.4"/><circle cx="270" cy="70" r="32" fill="#efe6d2" stroke="${INK}" stroke-width="2.4"/><circle cx="282" cy="64" r="6" fill="#7dcea0"/><path d="M78 98 Q36 52 52 106" fill="none" stroke="#efe6d2" stroke-width="10"/>`);
ART.b3_lich = person(cave, { skin: '#e6e0d4', hair: '#f4efe4', eye: '#7dcea0', hairStyle: 'hood', hood: '#1c2438', cloth: '#1c2438', weapon: staff(300, 158, '#7dcea0') });
ART.b3_raise = motif(cave, `<path d="M108 156 V86 Q180 32 252 86 V156" fill="#efe6d2" stroke="${INK}" stroke-width="2.4"/><circle cx="158" cy="94" r="7" fill="#1a1220"/><circle cx="202" cy="94" r="7" fill="#1a1220"/>`);
ART.b3_drain = motif(cave, `<path d="M180 14 C136 58 130 104 180 156 C230 104 224 58 180 14 Z" fill="#8a2030" stroke="${INK}" stroke-width="2.4"/><path d="M166 62 Q180 50 194 66" fill="none" stroke="#f0a0a8" stroke-width="4"/>`);
ART.b4_whelp = wideArt(firebg, `<ellipse cx="160" cy="110" rx="102" ry="40" fill="#d06438" stroke="${INK}" stroke-width="2.4"/><circle cx="264" cy="74" r="34" fill="#e07040" stroke="${INK}" stroke-width="2.4"/><circle cx="276" cy="66" r="6" fill="#f2c14e"/>`);
ART.b4_drakeknight = person(firebg, { hair: '#2a1c18', eye: '#e07030', hairStyle: 'short', cloth: '#6a3030', armor: '#8a4030', circlet: '#8a4030', weapon: sword(300, 138, 8, '#f0d48a') });
ART.b4_priest = person(firebg, { hair: '#f0d48a', hairHi: '#fff4c8', hairStyle: 'long', eye: '#e07030', cloth: '#8a4030', trim: '#f0d48a', weapon: staff(300, 158, '#ffb24a') });
ART.b4_elder = wideArt(firebg, `<ellipse cx="154" cy="112" rx="116" ry="44" fill="#a83828" stroke="${INK}" stroke-width="2.4"/><circle cx="272" cy="68" r="38" fill="#c45028" stroke="${INK}" stroke-width="2.4"/><circle cx="286" cy="60" r="7" fill="#f2c14e"/><path d="M86 94 Q36 46 30 100" fill="#d06438" stroke="${INK}" stroke-width="2.2"/>`);
ART.b4_azhkar = wideArt(sky('#4a1d18', '#f0a04a', '<circle cx="180" cy="22" r="20" fill="#ffe08a"/>'), `<ellipse cx="164" cy="118" rx="120" ry="44" fill="#8a2030" stroke="${INK}" stroke-width="2.6"/><path d="M118 68 Q112 18 168 14 Q224 18 218 70 Q202 112 168 118 Q134 112 118 68 Z" fill="#a83828" stroke="${INK}" stroke-width="2.6"/>${eye(146, 62, '#f2c14e', -4)}${eye(190, 62, '#f2c14e', 4)}<path d="M128 24 L168 2 L208 24 Z" fill="#f2c14e" stroke="#1a1220" stroke-width="2.2"/>`);
ART.b4_breath = motif(firebg, `<path d="M12 116 C82 42 204 42 348 112 C250 86 160 108 12 142 Z" fill="#ff8a32" stroke="${INK}" stroke-width="2.4"/><path d="M60 108 C124 70 200 78 274 108" fill="none" stroke="#ffe08a" stroke-width="6"/>`);
ART.b4_hoard = motif(cave, `<ellipse cx="180" cy="128" rx="110" ry="32" fill="#f2c14e" stroke="${INK}" stroke-width="2.4"/><circle cx="136" cy="94" r="20" fill="#ffe08a" stroke="${INK}" stroke-width="2"/><circle cx="184" cy="78" r="24" fill="#f2c14e" stroke="${INK}" stroke-width="2"/><circle cx="226" cy="100" r="16" fill="#ffe08a" stroke="${INK}" stroke-width="2"/>`);
ART.b4_scale = motif(firebg, `<path d="M98 22 Q180 2 262 22 L284 156 H76 Z" fill="#8a4030" stroke="${INK}" stroke-width="2.4"/><path d="M114 62 H246 M106 96 H254 M116 130 H244" stroke="#f0d48a" stroke-width="5"/>`);

function portraitMarkup(key) {
  const frames = {
    you: { bg: '#2a3a58', face: { skin: '#f0d0b4', skinShadow: '#d8b094', hair: '#c5d4e6', hairHi: '#eef4fb', eye: '#3d6ea8', hairStyle: 'short' }, cloth: '#243044', trim: '#f2c14e' },
    goblins: { bg: '#3a3048', face: { skin: '#7cbc52', skinShadow: '#5a9a3c', hair: '#3f6a28', eye: '#f2c14e', hairStyle: 'short' }, cloth: '#4a6a32' },
    skeletons: { bg: '#2a2438', face: { skin: '#efe6d2', skinShadow: '#d2c6b0', hair: '#d9d0c0', eye: '#3a3028', hairStyle: 'short' }, cloth: '#6a6458' },
    slimes: { bg: '#3d5a48', face: { skin: '#5dca6a', skinShadow: '#3f9a4a', hair: '#3f9a4a', eye: '#1b6a38', hairStyle: 'short' }, cloth: '#3f9a4a' },
    cult: { bg: '#4a1d18', face: { skin: '#f0c2a0', skinShadow: '#d8a888', hair: '#2a1c18', eye: '#e07030', hairStyle: 'hood', hood: '#6a2418' }, cloth: '#6a2418' },
    bandits: { bg: '#1b2744', face: { skin: '#efc2a0', skinShadow: '#d7a888', hair: '#1c1a22', hairHi: '#5a5568', eye: '#4a3d62', hairStyle: 'short' }, cloth: '#2a3144', mask: '#1c2233' },
    golems: { bg: '#6a7068', face: { skin: '#9aa0a4', skinShadow: '#7a8084', hair: '#6a7068', eye: '#f2c14e', hairStyle: 'short' }, cloth: '#7a7e84' },
    ogre: { bg: '#4a1d18', face: { skin: '#b08958', skinShadow: '#8a6840', hair: '#5a4030', eye: '#f2c14e', hairStyle: 'short' }, cloth: '#8a4030' },
    lich: { bg: '#2a2438', face: { skin: '#d5d0c4', skinShadow: '#b8b2a6', hair: '#efe6d2', eye: '#7dcea0', hairStyle: 'hood', hood: '#2a3148' }, cloth: '#2a3148' },
    troll: { bg: '#4a1d18', face: { skin: '#a87848', skinShadow: '#8a6038', hair: '#5a4030', eye: '#f2c14e', hairStyle: 'short' }, cloth: '#8a4030' },
    witch: { bg: '#3d5a48', face: { skin: '#f6d2b8', skinShadow: '#e4b49a', hair: '#3d6a48', hairHi: '#7dcea0', eye: '#c9b6ff', hairStyle: 'long' }, cloth: '#2f5a40' },
    lichking: { bg: '#1c2438', face: { skin: '#e6e0d4', skinShadow: '#c8c2b4', hair: '#f4efe4', eye: '#7dcea0', hairStyle: 'hood', hood: '#1c2438' }, cloth: '#1c2438' },
    dragon: { bg: '#4a1d18', face: { skin: '#c45028', skinShadow: '#8a3020', hair: '#8a2030', eye: '#f2c14e', hairStyle: 'spiky' }, cloth: '#8a2030' },
    wolves: { bg: '#8eb7e6', face: { skin: '#8a8f98', skinShadow: '#6a7078', hair: '#5a6068', eye: '#f2c14e', hairStyle: 'short' }, cloth: '#6a7078' },
    kobolds: { bg: '#4a1d18', face: { skin: '#d4944a', skinShadow: '#b87830', hair: '#8a4a20', eye: '#f2c14e', hairStyle: 'short' }, cloth: '#6a4328' },
    spiders: { bg: '#2a2438', face: { skin: '#5a2a78', skinShadow: '#3a1a58', hair: '#3a1a58', eye: '#7dcea0', hairStyle: 'short' }, cloth: '#3a1a58' },
    thornkin: { bg: '#3d5a48', face: { skin: '#6a5a38', skinShadow: '#4a3a28', hair: '#3f5a28', eye: '#f2c14e', hairStyle: 'short' }, cloth: '#3f5a28' },
    owlbears: { bg: '#1b2744', face: { skin: '#8a6840', skinShadow: '#6a4a28', hair: '#5a4030', eye: '#f2c14e', hairStyle: 'short' }, cloth: '#6a4a28' },
    wights: { bg: '#1c2438', face: { skin: '#c8c2b4', skinShadow: '#a8a294', hair: '#2a3148', eye: '#7dcea0', hairStyle: 'hood', hood: '#2a3148' }, cloth: '#2a3148' },
    ghouls: { bg: '#2a2438', face: { skin: '#8a9a78', skinShadow: '#6a7a58', hair: '#3a4030', eye: '#f2c14e', hairStyle: 'short' }, cloth: '#3a4030' },
    drakes: { bg: '#4a1d18', face: { skin: '#c45028', skinShadow: '#8a3020', hair: '#8a2030', eye: '#f2c14e', hairStyle: 'spiky' }, cloth: '#8a2030' },
    scaleborn: { bg: '#4a1d18', face: { skin: '#c47858', skinShadow: '#a45a40', hair: '#2a1c18', eye: '#f2c14e', hairStyle: 'short' }, cloth: '#8a2030' },
    harpies: { bg: '#1b2744', face: { skin: '#c4a888', skinShadow: '#a48868', hair: '#2a2438', eye: '#f2c14e', hairStyle: 'long' }, cloth: '#4a4038' },
    broodmother: { bg: '#2a2438', face: { skin: '#5a2a78', skinShadow: '#3a1a58', hair: '#3a1a58', eye: '#7dcea0', hairStyle: 'short' }, cloth: '#3a1a58' },
    graveknight: { bg: '#1c2438', face: { skin: '#c8c2b4', skinShadow: '#a8a294', hair: '#1c1a22', eye: '#7dcea0', hairStyle: 'hood', hood: '#1c2438' }, cloth: '#2a3148' },
    wyvern: { bg: '#4a5568', face: { skin: '#6a7a48', skinShadow: '#4a5a30', hair: '#5a6a38', eye: '#f2c14e', hairStyle: 'spiky' }, cloth: '#4a5a30' },
    elderdrake: { bg: '#4a1d18', face: { skin: '#a83828', skinShadow: '#8a2030', hair: '#8a2030', eye: '#f2c14e', hairStyle: 'spiky' }, cloth: '#8a2030' },
  };
  const p = frames[key] || frames.you;
  const id = 'psky' + (++GRAD);
  const bg = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.bg}"/><stop offset="1" stop-color="#120e18"/></linearGradient></defs><rect width="180" height="180" fill="url(#${id})"/>`;
  const faceOpts = Object.assign({}, p.face, { mask: p.mask });
  return svgWrap(bg + `<g transform="translate(90 112) scale(1.05) translate(-168 -70)">${body(168, { cloth: p.cloth, trim: p.trim || '#f2c14e', skin: p.face.skin })}${face(168, 70, faceOpts)}</g>`, '0 0 180 180');
}

function uniquify(svg) {
  const n = ++CALL;
  return svg.replace(/id="(sky\d+)"/g, 'id="$1_' + n + '"').replace(/url\(#(sky\d+)\)/g, 'url(#$1_' + n + ')');
}

var BETA_ART = {
  wound: 1, pal_zealot: 1, pal_smitewave: 1, pal_brand: 1, pal_martyr: 1,
  mag_lock: 1, mag_glacier: 1, mag_still: 1, mag_mirror: 1,
  shi_execute: 1, shi_hunter: 1, shi_mark: 1, shi_wire: 1
};

var NEW_ART = {
  x_wolfpup: 1, x_direwolf: 1, x_kobold: 1, x_miner: 1, x_spiderling: 1, x_spider: 1, x_weaver: 1,
  x_thornling: 1, x_thornbeast: 1, x_owlcub: 1, x_owlbear: 1, x_wight: 1, x_cryptwraith: 1,
  x_ghoul: 1, x_ghoulking: 1, x_firedrake: 1, x_scaleacolyte: 1, x_scaleknight: 1, x_harpy: 1,
  x_harpyqueen: 1, x_broodmother: 1, x_graveknight: 1, x_wyvern: 1, x_elderdrake: 1
};

function cardArtSrc(id) {
  var d = CARDS[id];
  if (BETA_ART[id]) return 'betaartwork/' + id + '.jpg';
  if (d && d.lineReward) return 'linecards/' + id + '.jpg';
  if (NEW_ART[id]) return 'newart1/' + id + '.jpg';
  return 'art/' + id + '.jpg';
}

function cardArtSVG(id) {
  return `<img class="illust" src="${cardArtSrc(id)}" alt="" draggable="false" data-id="${id}" onerror="artImgFallback(this)">`;
}

var NEW_PORTRAITS = {
  wolves: 1, kobolds: 1, spiders: 1, thornkin: 1, owlbears: 1, wights: 1, ghouls: 1,
  drakes: 1, scaleborn: 1, harpies: 1, broodmother: 1, graveknight: 1, wyvern: 1, elderdrake: 1
};

function portraitSVG(key) {
  var src = NEW_PORTRAITS[key] ? 'newart1/p-' + key + '.jpg' : 'art/p-' + key + '.jpg';
  return `<img class="illust" src="${src}" alt="" data-kind="p" data-id="${key}" onerror="artImgFallback(this)">`;
}

function commanderArtSrc(id) {
  var c = typeof COMMANDERS !== 'undefined' && COMMANDERS[id];
  return c ? c.art : 'art/p-you.jpg';
}

function commanderFaceSrc(id) {
  var c = typeof COMMANDERS !== 'undefined' && COMMANDERS[id];
  return c && c.face ? c.face : commanderArtSrc(id);
}

function commanderPortraitSVG(id) {
  return `<img class="illust" src="${commanderFaceSrc(id)}" alt="" data-kind="p" data-id="you" onerror="artImgFallback(this)">`;
}

function artImgFallback(img) {
  let svg;
  if (img.dataset.kind === 'p') svg = portraitMarkup(img.dataset.id);
  else {
    const id = img.dataset.id;
    svg = uniquify(ART[id] || svgWrap(sky('#3a3156', '#1b1424') + face(180, 70, { hair: '#3b271c', hairStyle: 'short', eye: '#3d6ea8' })));
  }
  img.outerHTML = svg;
}
