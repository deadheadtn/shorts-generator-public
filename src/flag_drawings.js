// High-accuracy procedural flag drawings for real and fake flags.
// Pure Canvas 2D rendering functions, resolution-independent.

// Official height:width ratio of every flag drawRealFlag knows (the 3D flag is cut to these).
export const FLAG_RATIOS = {
  Germany: 3 / 5, France: 2 / 3, Italy: 2 / 3, Japan: 2 / 3, Spain: 2 / 3, Poland: 5 / 8, Argentina: 9 / 14,
  Sweden: 5 / 8, Norway: 8 / 11, Finland: 11 / 18, Denmark: 28 / 37, Belgium: 13 / 15, Netherlands: 2 / 3,
  Ireland: 1 / 2, Austria: 2 / 3, Greece: 2 / 3, Switzerland: 1, Ukraine: 2 / 3, USA: 10 / 19, Brazil: 7 / 10
};

export function drawRealFlag(ctx, country, w, h) {
  ctx.save();
  ctx.clearRect(0, 0, w, h);

  switch (country.toLowerCase()) {
    case 'germany': {
      // 3 equal horizontal stripes: Black, Red, Gold
      const sh = h / 3;
      ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, w, sh + 1);
      ctx.fillStyle = '#dd0000'; ctx.fillRect(0, sh, w, sh + 1);
      ctx.fillStyle = '#ffce00'; ctx.fillRect(0, sh * 2, w, sh + 1);
      break;
    }
    case 'france': {
      // 3 equal vertical stripes: Blue, White, Red
      const sw = w / 3;
      ctx.fillStyle = '#002654'; ctx.fillRect(0, 0, sw + 1, h);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(sw, 0, sw + 1, h);
      ctx.fillStyle = '#ce1126'; ctx.fillRect(sw * 2, 0, sw + 1, h);
      break;
    }
    case 'italy': {
      // 3 equal vertical stripes: Green, White, Red
      const sw = w / 3;
      ctx.fillStyle = '#008c45'; ctx.fillRect(0, 0, sw + 1, h);
      ctx.fillStyle = '#f4f5f0'; ctx.fillRect(sw, 0, sw + 1, h);
      ctx.fillStyle = '#cd212a'; ctx.fillRect(sw * 2, 0, sw + 1, h);
      break;
    }
    case 'japan': {
      // White field with centered red disc (diameter = 3/5 height)
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#bc002d';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, h * 0.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'spain': {
      // Red, Yellow (double width), Red horizontal stripes (1:2:1)
      const sh = h / 4;
      ctx.fillStyle = '#aa151b'; ctx.fillRect(0, 0, w, sh + 1);
      ctx.fillStyle = '#f1bf00'; ctx.fillRect(0, sh, w, sh * 2 + 1);
      ctx.fillStyle = '#aa151b'; ctx.fillRect(0, sh * 3, w, sh + 1);
      break;
    }
    case 'poland': {
      // White top, Red bottom
      const sh = h / 2;
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, sh + 1);
      ctx.fillStyle = '#dc143c'; ctx.fillRect(0, sh, w, sh + 1);
      break;
    }
    case 'argentina': {
      // Light blue, White, Light blue + golden sun
      const sh = h / 3;
      ctx.fillStyle = '#74acdf'; ctx.fillRect(0, 0, w, sh + 1);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, sh, w, sh + 1);
      ctx.fillStyle = '#74acdf'; ctx.fillRect(0, sh * 2, w, sh + 1);
      // Sun
      ctx.fillStyle = '#f6b40e';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, sh * 0.36, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'sweden': {
      // Blue field with Yellow Nordic cross (5:2:9 by 4:2:4)
      ctx.fillStyle = '#006aa7'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fecc02';
      ctx.fillRect(w * 5 / 16, 0, w * 2 / 16, h);
      ctx.fillRect(0, h * 4 / 10, w, h * 2 / 10);
      break;
    }
    case 'norway': {
      // Red field with white-bordered blue Nordic cross
      ctx.fillStyle = '#ba0c2f'; ctx.fillRect(0, 0, w, h);
      // White cross
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(w * 6 / 22, 0, w * 4 / 22, h);
      ctx.fillRect(0, h * 6 / 16, w, h * 4 / 16);
      // Blue inner cross
      ctx.fillStyle = '#00205b';
      ctx.fillRect(w * 7 / 22, 0, w * 2 / 22, h);
      ctx.fillRect(0, h * 7 / 16, w, h * 2 / 16);
      break;
    }
    case 'finland': {
      // White field with blue Nordic cross
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#002f6c';
      ctx.fillRect(w * 5 / 18, 0, w * 3 / 18, h);
      ctx.fillRect(0, h * 4 / 11, w, h * 3 / 11);
      break;
    }
    case 'denmark': {
      // Red field with white Nordic cross
      ctx.fillStyle = '#c60c30'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(w * 12 / 37, 0, w * 4 / 37, h);
      ctx.fillRect(0, h * 12 / 28, w, h * 4 / 28);
      break;
    }
    case 'belgium': {
      // Vertical stripes: Black, Yellow, Red
      const sw = w / 3;
      ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, sw + 1, h);
      ctx.fillStyle = '#fdd100'; ctx.fillRect(sw, 0, sw + 1, h);
      ctx.fillStyle = '#ef3340'; ctx.fillRect(sw * 2, 0, sw + 1, h);
      break;
    }
    case 'netherlands': {
      // Horizontal stripes: Red, White, Blue
      const sh = h / 3;
      ctx.fillStyle = '#ae1c28'; ctx.fillRect(0, 0, w, sh + 1);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, sh, w, sh + 1);
      ctx.fillStyle = '#21468b'; ctx.fillRect(0, sh * 2, w, sh + 1);
      break;
    }
    case 'ireland': {
      // Vertical stripes: Green, White, Orange
      const sw = w / 3;
      ctx.fillStyle = '#169b62'; ctx.fillRect(0, 0, sw + 1, h);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(sw, 0, sw + 1, h);
      ctx.fillStyle = '#ff883e'; ctx.fillRect(sw * 2, 0, sw + 1, h);
      break;
    }
    case 'austria': {
      // Horizontal stripes: Red, White, Red
      const sh = h / 3;
      ctx.fillStyle = '#ed2939'; ctx.fillRect(0, 0, w, sh + 1);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, sh, w, sh + 1);
      ctx.fillStyle = '#ed2939'; ctx.fillRect(0, sh * 2, w, sh + 1);
      break;
    }
    case 'greece': {
      // 9 stripes blue/white + blue canton with white cross
      const sh = h / 9;
      for (let i = 0; i < 9; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#0d5eaf' : '#ffffff';
        ctx.fillRect(0, i * sh, w, sh + 1);
      }
      const cw = sh * 5;
      ctx.fillStyle = '#0d5eaf'; ctx.fillRect(0, 0, cw, sh * 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cw * 2 / 5, 0, cw / 5, sh * 5);
      ctx.fillRect(0, (sh * 5) * 2 / 5, cw, (sh * 5) / 5);
      break;
    }
    case 'switzerland': {
      // Red field with white equilateral cross
      ctx.fillStyle = '#da291c'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffffff';
      const armW = w * 0.18, armL = h * 0.58;
      // Vertical bar
      ctx.fillRect(w / 2 - armW / 2, h / 2 - armL / 2, armW, armL);
      // Horizontal bar
      ctx.fillRect(w / 2 - armL / 2, h / 2 - armW / 2, armL, armW);
      break;
    }
    case 'ukraine': {
      // Horizontal stripes: Blue top, Yellow bottom
      const sh = h / 2;
      ctx.fillStyle = '#0057b7'; ctx.fillRect(0, 0, w, sh + 1);
      ctx.fillStyle = '#ffd700'; ctx.fillRect(0, sh, w, sh + 1);
      break;
    }
    case 'usa': {
      // 13 stripes red/white + blue canton
      const sh = h / 13;
      for (let i = 0; i < 13; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#b22234' : '#ffffff';
        ctx.fillRect(0, i * sh, w, sh + 1);
      }
      ctx.fillStyle = '#3c3b6e';
      ctx.fillRect(0, 0, w * 0.42, sh * 7);
      ctx.fillStyle = '#ffffff';
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 5; c++) {
          ctx.beginPath();
          ctx.arc(w * 0.05 + c * (w * 0.08), sh * 0.8 + r * (sh * 1.6), sh * 0.28, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'brazil': {
      // Green field, Yellow rhombus, Blue celestial circle
      ctx.fillStyle = '#009c3b'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffdf00';
      ctx.beginPath();
      ctx.moveTo(w / 2, h * 0.1);
      ctx.lineTo(w * 0.92, h / 2);
      ctx.lineTo(w / 2, h * 0.9);
      ctx.lineTo(w * 0.08, h / 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#002776';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, h * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = h * 0.035;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2 + h * 0.04, h * 0.24, -Math.PI * 0.8, -Math.PI * 0.2);
      ctx.stroke();
      break;
    }
    default: {
      ctx.fillStyle = '#334155'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffffff'; ctx.font = `700 ${h * 0.2}px sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(country, w / 2, h / 2);
    }
  }
  ctx.restore();
}

// Every fake is one deliberate mistake on a real flag. Keyed by country, then by fake_type; the first
// type listed is the default when the manifest names none. `reason` is what the reveal card prints.
export const FAKE_FLAGS = {
  germany: {
    inverted: { reason: 'Upside down! Black belongs on top.', draw: (c, w, h) => hstripes(c, w, h, ['#ffce00', '#dd0000', '#000000']) }
  },
  france: {
    mirrored: { reason: 'Mirrored! Blue belongs next to the pole.', draw: (c, w, h) => vstripes(c, w, h, ['#ce1126', '#ffffff', '#002654']) }
  },
  japan: {
    star: { reason: 'A star! Japan has a round red sun.', draw: (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); star(c, w / 2, h / 2, h * 0.32, '#bc002d'); } }
  },
  sweden: {
    red_cross: { reason: 'Red cross! Sweden\'s cross is yellow.', draw: (c, w, h) => nordic(c, w, h, '#006aa7', '#ef4444', 5 / 16, 2 / 16, 4 / 10, 2 / 10) }
  },
  switzerland: {
    inverted: { reason: 'Colours swapped! That is the Red Cross emblem.', draw: (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); swissCross(c, w, h, '#da291c'); } }
  },
  italy: {
    orange_stripe: { reason: 'Orange stripe! Italy ends in red, Ireland in orange.', draw: (c, w, h) => vstripes(c, w, h, ['#008c45', '#f4f5f0', '#ff883e']) }
  },
  netherlands: {
    inverted: { reason: 'Upside down! Red belongs on top.', draw: (c, w, h) => hstripes(c, w, h, ['#21468b', '#ffffff', '#ae1c28']) }
  },
  poland: {
    inverted: { reason: 'Red on top is Indonesia. Poland is white on top.', draw: (c, w, h) => hstripes(c, w, h, ['#dc143c', '#ffffff']) }
  },
  ukraine: {
    inverted: { reason: 'Upside down! Blue sky goes above the yellow wheat.', draw: (c, w, h) => hstripes(c, w, h, ['#ffd700', '#0057b7']) }
  },
  belgium: {
    mirrored: { reason: 'Mirrored! Black belongs next to the pole.', draw: (c, w, h) => vstripes(c, w, h, ['#ef3340', '#fdd100', '#000000']) }
  },
  ireland: {
    mirrored: { reason: 'Orange first is Côte d\'Ivoire. Ireland starts green.', draw: (c, w, h) => vstripes(c, w, h, ['#ff883e', '#ffffff', '#169b62']) }
  },
  norway: {
    no_blue: { reason: 'No blue cross! That is Denmark.', draw: (c, w, h) => nordic(c, w, h, '#ba0c2f', '#ffffff', 6 / 22, 4 / 22, 6 / 16, 4 / 16) }
  },
  finland: {
    red_cross: { reason: 'Red cross! Finland\'s cross is blue.', draw: (c, w, h) => nordic(c, w, h, '#ffffff', '#c60c30', 5 / 18, 3 / 18, 4 / 11, 3 / 11) }
  },
  denmark: {
    blue_cross: { reason: 'Blue cross! Denmark\'s cross is white.', draw: (c, w, h) => nordic(c, w, h, '#c60c30', '#00205b', 12 / 37, 4 / 37, 12 / 28, 4 / 28) }
  },
  greece: {
    seven_stripes: { reason: 'Only 7 stripes! Greece has 9.', draw: (c, w, h) => greekStripes(c, w, h, 7) }
  },
  usa: {
    eleven_stripes: { reason: 'Only 11 stripes! The US flag has 13.', draw: (c, w, h) => usaStripes(c, w, h, 11) }
  },
  austria: {
    white_outside: { reason: 'White on the outside! Austria is red, white, red.', draw: (c, w, h) => hstripes(c, w, h, ['#ffffff', '#ed2939', '#ffffff']) }
  },
  spain: {
    inverted: { reason: 'Yellow on the outside! Spain\'s red bands frame the yellow.', draw: (c, w, h) => { const sh = h / 4; c.fillStyle = '#f1bf00'; c.fillRect(0, 0, w, sh + 1); c.fillStyle = '#aa151b'; c.fillRect(0, sh, w, sh * 2 + 1); c.fillStyle = '#f1bf00'; c.fillRect(0, sh * 3, w, sh + 1); } }
  },
  brazil: {
    red_globe: { reason: 'Red globe! Brazil\'s globe is blue.', draw: (c, w, h) => { drawRealFlag(c, 'brazil', w, h); c.fillStyle = '#b91c1c'; c.beginPath(); c.arc(w / 2, h / 2, h * 0.24, 0, Math.PI * 2); c.fill(); } }
  }
};

function hstripes(c, w, h, colors) {
  const sh = h / colors.length;
  colors.forEach((col, i) => { c.fillStyle = col; c.fillRect(0, sh * i, w, sh + 1); });
}
function vstripes(c, w, h, colors) {
  const sw = w / colors.length;
  colors.forEach((col, i) => { c.fillStyle = col; c.fillRect(sw * i, 0, sw + 1, h); });
}
function nordic(c, w, h, field, cross, x0, xw, y0, yh) {
  c.fillStyle = field; c.fillRect(0, 0, w, h);
  c.fillStyle = cross; c.fillRect(w * x0, 0, w * xw, h); c.fillRect(0, h * y0, w, h * yh);
}
function swissCross(c, w, h, color) {
  c.fillStyle = color;
  const armW = w * 0.18, armL = h * 0.58;
  c.fillRect(w / 2 - armW / 2, h / 2 - armL / 2, armW, armL);
  c.fillRect(w / 2 - armL / 2, h / 2 - armW / 2, armL, armW);
}
function star(c, cx, cy, outerR, color) {
  const innerR = outerR * 0.42;
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = cx + Math.cos(angle) * r, y = cy + Math.sin(angle) * r;
    if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
  }
  c.closePath();
  c.fill();
}
function greekStripes(c, w, h, n) {
  const sh = h / n;
  for (let i = 0; i < n; i++) { c.fillStyle = i % 2 === 0 ? '#0d5eaf' : '#ffffff'; c.fillRect(0, i * sh, w, sh + 1); }
  const cw = sh * 5;
  c.fillStyle = '#0d5eaf'; c.fillRect(0, 0, cw, sh * 5);
  c.fillStyle = '#ffffff'; c.fillRect(cw * 2 / 5, 0, cw / 5, sh * 5); c.fillRect(0, (sh * 5) * 2 / 5, cw, (sh * 5) / 5);
}
function usaStripes(c, w, h, n) {
  const sh = h / n;
  for (let i = 0; i < n; i++) { c.fillStyle = i % 2 === 0 ? '#b22234' : '#ffffff'; c.fillRect(0, i * sh, w, sh + 1); }
  c.fillStyle = '#3c3b6e'; c.fillRect(0, 0, w * 0.42, sh * Math.ceil(n / 2));
  c.fillStyle = '#ffffff';
  for (let r = 0; r < 4; r++) for (let col = 0; col < 5; col++) {
    c.beginPath(); c.arc(w * 0.05 + col * (w * 0.08), sh * 0.8 + r * (sh * 1.6), sh * 0.28, 0, Math.PI * 2); c.fill();
  }
}

export function fakeTypesFor(country) {
  return Object.keys(FAKE_FLAGS[country.toLowerCase()] || {});
}

export function drawFakeFlag(ctx, country, fakeType, w, h) {
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  const types = FAKE_FLAGS[country.toLowerCase()];
  const fake = types && (types[fakeType] || types[Object.keys(types)[0]]);
  if (fake) fake.draw(ctx, w, h);
  else drawRealFlag(ctx, country, w, h);
  ctx.restore();
}
