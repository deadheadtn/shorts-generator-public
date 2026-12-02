/**
 * Procedural National Flag Texture Generator
 * Creates crisp, high-resolution CanvasTextures for 3D sphere contenders.
 */
import * as THREE from 'three';

export const COUNTRY_LIST = [
  { id: 'usa', name: 'USA', emoji: '🇺🇸', code: 'USA' },
  { id: 'brazil', name: 'Brazil', emoji: '🇧🇷', code: 'BRA' },
  { id: 'france', name: 'France', emoji: '🇫🇷', code: 'FRA' },
  { id: 'japan', name: 'Japan', emoji: '🇯🇵', code: 'JPN' },
  { id: 'germany', name: 'Germany', emoji: '🇩🇪', code: 'GER' },
  { id: 'uk', name: 'UK', emoji: '🇬🇧', code: 'GBR' },
  { id: 'mexico', name: 'Mexico', emoji: '🇲🇽', code: 'MEX' },
  { id: 'canada', name: 'Canada', emoji: '🇨🇦', code: 'CAN' },
  { id: 'argentina', name: 'Argentina', emoji: '🇦🇷', code: 'ARG' },
  { id: 'italy', name: 'Italy', emoji: '🇮🇹', code: 'ITA' },
  { id: 'spain', name: 'Spain', emoji: '🇪🇸', code: 'ESP' },
  { id: 'india', name: 'India', emoji: '🇮🇳', code: 'IND' },
  { id: 'australia', name: 'Australia', emoji: '🇦🇺', code: 'AUS' },
  { id: 'south_korea', name: 'S. Korea', emoji: '🇰🇷', code: 'KOR' },
  { id: 'morocco', name: 'Morocco', emoji: '🇲🇦', code: 'MAR' },
  { id: 'nigeria', name: 'Nigeria', emoji: '🇳🇬', code: 'NGA' },
  { id: 'turkey', name: 'Turkey', emoji: '🇹🇷', code: 'TUR' },
  { id: 'portugal', name: 'Portugal', emoji: '🇵🇹', code: 'POR' },
  { id: 'netherlands', name: 'Netherlands', emoji: '🇳🇱', code: 'NLD' },
  { id: 'switzerland', name: 'Switzerland', emoji: '🇨🇭', code: 'SUI' },
  { id: 'sweden', name: 'Sweden', emoji: '🇸🇪', code: 'SWE' },
  { id: 'colombia', name: 'Colombia', emoji: '🇨🇴', code: 'COL' },
  { id: 'egypt', name: 'Egypt', emoji: '🇪🇬', code: 'EGY' },
  { id: 'poland', name: 'Poland', emoji: '🇵🇱', code: 'POL' },
  { id: 'norway', name: 'Norway', emoji: '🇳🇴', code: 'NOR' },
  { id: 'denmark', name: 'Denmark', emoji: '🇩🇰', code: 'DEN' },
  { id: 'belgium', name: 'Belgium', emoji: '🇧🇪', code: 'BEL' },
  { id: 'greece', name: 'Greece', emoji: '🇬🇷', code: 'GRE' },
  { id: 'croatia', name: 'Croatia', emoji: '🇭🇷', code: 'CRO' },
  { id: 'south_africa', name: 'S. Africa', emoji: '🇿🇦', code: 'RSA' },
  { id: 'new_zealand', name: 'New Zealand', emoji: '🇳🇿', code: 'NZL' },
  { id: 'ireland', name: 'Ireland', emoji: '🇮🇪', code: 'IRL' },
  // 18 Additional Nations for 50 Countries Parity
  { id: 'chile', name: 'Chile', emoji: '🇨🇱', code: 'CHI' },
  { id: 'peru', name: 'Peru', emoji: '🇵🇪', code: 'PER' },
  { id: 'saudi_arabia', name: 'Saudi Arabia', emoji: '🇸🇦', code: 'KSA' },
  { id: 'uruguay', name: 'Uruguay', emoji: '🇺🇾', code: 'URU' },
  { id: 'jamaica', name: 'Jamaica', emoji: '🇯🇲', code: 'JAM' },
  { id: 'senegal', name: 'Senegal', emoji: '🇸🇳', code: 'SEN' },
  { id: 'ghana', name: 'Ghana', emoji: '🇬🇭', code: 'GHA' },
  { id: 'cameroon', name: 'Cameroon', emoji: '🇨🇲', code: 'CMR' },
  { id: 'iceland', name: 'Iceland', emoji: '🇮🇸', code: 'ISL' },
  { id: 'finland', name: 'Finland', emoji: '🇫🇮', code: 'FIN' },
  { id: 'austria', name: 'Austria', emoji: '🇦🇹', code: 'AUT' },
  { id: 'czechia', name: 'Czechia', emoji: '🇨🇿', code: 'CZE' },
  { id: 'ukraine', name: 'Ukraine', emoji: '🇺🇦', code: 'UKR' },
  { id: 'romania', name: 'Romania', emoji: '🇷🇴', code: 'ROU' },
  { id: 'hungary', name: 'Hungary', emoji: '🇭🇺', code: 'HUN' },
  { id: 'philippines', name: 'Philippines', emoji: '🇵🇭', code: 'PHI' },
  { id: 'vietnam', name: 'Vietnam', emoji: '🇻🇳', code: 'VIE' },
  { id: 'algeria', name: 'Algeria', emoji: '🇩🇿', code: 'ALG' }
];

export function createFlagTexture(countryId) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const w = 512;
  const h = 256;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  switch (countryId) {
    case 'usa': {
      const sh = h / 13;
      for (let i = 0; i < 13; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#b22234' : '#ffffff';
        ctx.fillRect(0, i * sh, w, sh);
      }
      ctx.fillStyle = '#3c3b6e';
      ctx.fillRect(0, 0, w * 0.45, sh * 7);
      ctx.fillStyle = '#ffffff';
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 6; c++) {
          ctx.beginPath();
          ctx.arc(20 + c * 35, 14 + r * 24, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'france': {
      ctx.fillStyle = '#0055a4';
      ctx.fillRect(0, 0, w / 3, h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(w / 3, 0, w / 3, h);
      ctx.fillStyle = '#ef4135';
      ctx.fillRect((w / 3) * 2, 0, w / 3, h);
      break;
    }
    case 'brazil': {
      ctx.fillStyle = '#009c3b';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffdf00';
      ctx.beginPath();
      ctx.moveTo(w / 2, 20);
      ctx.lineTo(w - 30, h / 2);
      ctx.lineTo(w / 2, h - 20);
      ctx.lineTo(30, h / 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#002776';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2 + 10, 56, -Math.PI * 0.8, -Math.PI * 0.2);
      ctx.stroke();
      break;
    }
    case 'japan': {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#bc002d';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 70, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'germany': {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h / 3);
      ctx.fillStyle = '#dd0000';
      ctx.fillRect(0, h / 3, w, h / 3);
      ctx.fillStyle = '#ffce00';
      ctx.fillRect(0, (h / 3) * 2, w, h / 3);
      break;
    }
    case 'uk': {
      ctx.fillStyle = '#012169';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 42;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(w, h);
      ctx.moveTo(w, 0); ctx.lineTo(0, h);
      ctx.stroke();
      ctx.strokeStyle = '#c8102e';
      ctx.lineWidth = 20;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(w, h);
      ctx.moveTo(w, 0); ctx.lineTo(0, h);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(w / 2 - 32, 0, 64, h);
      ctx.fillRect(0, h / 2 - 32, w, 64);
      ctx.fillStyle = '#c8102e';
      ctx.fillRect(w / 2 - 18, 0, 36, h);
      ctx.fillRect(0, h / 2 - 18, w, 36);
      break;
    }
    case 'mexico': {
      ctx.fillStyle = '#006847';
      ctx.fillRect(0, 0, w / 3, h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(w / 3, 0, w / 3, h);
      ctx.fillStyle = '#ce1126';
      ctx.fillRect((w / 3) * 2, 0, w / 3, h);
      ctx.fillStyle = '#784614';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 28, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'canada': {
      ctx.fillStyle = '#ff0000';
      ctx.fillRect(0, 0, w * 0.25, h);
      ctx.fillRect(w * 0.75, 0, w * 0.25, h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(w * 0.25, 0, w * 0.5, h);
      ctx.fillStyle = '#ff0000';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 38, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'argentina': {
      ctx.fillStyle = '#74acdf';
      ctx.fillRect(0, 0, w, h / 3);
      ctx.fillRect(0, (h / 3) * 2, w, h / 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, h / 3, w, h / 3);
      ctx.fillStyle = '#f6b40e';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 26, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'italy': {
      ctx.fillStyle = '#008c45';
      ctx.fillRect(0, 0, w / 3, h);
      ctx.fillStyle = '#f4f5f0';
      ctx.fillRect(w / 3, 0, w / 3, h);
      ctx.fillStyle = '#cd212a';
      ctx.fillRect((w / 3) * 2, 0, w / 3, h);
      break;
    }
    case 'spain': {
      ctx.fillStyle = '#aa151b';
      ctx.fillRect(0, 0, w, h * 0.25);
      ctx.fillRect(0, h * 0.75, w, h * 0.25);
      ctx.fillStyle = '#f1bf00';
      ctx.fillRect(0, h * 0.25, w, h * 0.5);
      break;
    }
    case 'morocco': {
      ctx.fillStyle = '#c1272d';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#006233';
      ctx.lineWidth = 10;
      ctx.beginPath();
      const cx = w / 2, cy = h / 2, r = 52;
      for (let i = 0; i < 5; i++) {
        const a1 = (i * 4 * Math.PI) / 5 - Math.PI / 2;
        const x1 = cx + Math.cos(a1) * r;
        const y1 = cy + Math.sin(a1) * r;
        if (i === 0) ctx.moveTo(x1, y1);
        else ctx.lineTo(x1, y1);
      }
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'poland': {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h / 2);
      ctx.fillStyle = '#dc143c';
      ctx.fillRect(0, h / 2, w, h / 2);
      break;
    }
    case 'ukraine': {
      ctx.fillStyle = '#0057b7';
      ctx.fillRect(0, 0, w, h / 2);
      ctx.fillStyle = '#ffd700';
      ctx.fillRect(0, h / 2, w, h / 2);
      break;
    }
    case 'chile': {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h / 2);
      ctx.fillStyle = '#d52b1e';
      ctx.fillRect(0, h / 2, w, h / 2);
      ctx.fillStyle = '#0039a6';
      ctx.fillRect(0, 0, w / 3, h / 2);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(w / 6, h / 4, 18, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'peru': {
      ctx.fillStyle = '#d91023';
      ctx.fillRect(0, 0, w / 3, h);
      ctx.fillRect((w / 3) * 2, 0, w / 3, h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(w / 3, 0, w / 3, h);
      break;
    }
    case 'saudi_arabia': {
      ctx.fillStyle = '#006c35';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(w * 0.3, h * 0.48, w * 0.4, 12);
      break;
    }
    case 'uruguay': {
      for (let i = 0; i < 9; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#0038a8';
        ctx.fillRect(0, i * (h / 9), w, h / 9);
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w * 0.4, (h / 9) * 5);
      ctx.fillStyle = '#fcd116';
      ctx.beginPath();
      ctx.arc(w * 0.2, (h / 9) * 2.5, 24, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'jamaica': {
      ctx.fillStyle = '#009b3a';
      ctx.fillRect(0, 0, w, h / 2);
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, h / 2, w, h / 2);
      ctx.strokeStyle = '#fed100';
      ctx.lineWidth = 36;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(w, h);
      ctx.moveTo(w, 0); ctx.lineTo(0, h);
      ctx.stroke();
      break;
    }
    case 'austria': {
      ctx.fillStyle = '#ed2939';
      ctx.fillRect(0, 0, w, h / 3);
      ctx.fillRect(0, (h / 3) * 2, w, h / 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, h / 3, w, h / 3);
      break;
    }
    case 'algeria': {
      ctx.fillStyle = '#006633';
      ctx.fillRect(0, 0, w / 2, h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(w / 2, 0, w / 2, h);
      ctx.fillStyle = '#d21034';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(w / 2 + 12, h / 2, 34, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    default: {
      // Clean tricolor
      const hash = (countryId.charCodeAt(0) * 31 + (countryId.charCodeAt(1) || 0)) % 360;
      ctx.fillStyle = `hsl(${hash}, 70%, 45%)`;
      ctx.fillRect(0, 0, w / 3, h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(w / 3, 0, w / 3, h);
      ctx.fillStyle = `hsl(${(hash + 140) % 360}, 75%, 50%)`;
      ctx.fillRect((w / 3) * 2, 0, w / 3, h);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; // canvas pixels are sRGB; without this three treats them as linear and the flags go pastel
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.minFilter = THREE.LinearFilter;
  return texture;
}
