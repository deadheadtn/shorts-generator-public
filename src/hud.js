export class RetentionHUD {
  constructor(width = 1080, height = 1920) {
    this.width = width;
    this.height = height;
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;
    this.ctx = this.canvas.getContext('2d');
  }

  wrapText(ctx, text, x, y, maxWidth, lineHeight) {
    const words = text.split(' ');
    const lines = [];
    let currentLine = '';

    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      const testLine = currentLine.length > 0 ? `${currentLine} ${word}` : word;
      const metrics = ctx.measureText(testLine);

      if (metrics.width > maxWidth && currentLine.length > 0) {
        lines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine.length > 0) {
      lines.push(currentLine);
    }

    return lines;
  }

  getWordColor(word) {
    const clean = word.replace(/[^a-zA-Z0-9%]/g, '');
    // Numbers, metrics, percentages -> Electric Yellow
    if (/^(\d+[\d,]*%?|\d+K|\d+KG|\d+PSI|\d+MPH|\d+KMH|1%|50|100)$/i.test(clean) || /^\d+$/.test(clean)) {
      return '#ffe600';
    }
    // High-stakes action triggers -> Neon Crimson Pink
    if (/^(DOOM|CRUSH|DESTROY|KNOCKOUT|ELIMINATION|SURVIVE|SURVIVES|IMPOSSIBLE|DEADLY|LETHAL|FALL|SMASH|COLLIDE|VS|CRUNCH)$/i.test(clean)) {
      return '#ff2a55';
    }
    // High-value subjects / materials -> Electric Cyan
    if (/^(OBSIDIAN|DIAMOND|TITANIUM|GOLDEN|ANVIL|VAULT|MONOLITH|SUPERCAR|CHAMPION)$/i.test(clean)) {
      return '#00f3ff';
    }
    return '#ffffff';
  }

  getCategoryTag(config) {
    const arch = config.archetype || '';
    if (arch === 'stair_tumbler_doom') return '⚡ ULTIMATE STRENGTH TEST';
    if (arch === 'country_flag_royale') return '🏆 50 NATIONS KNOCKOUT';
    if (arch === 'industrial_shredder_asmr') return '💥 20,000 PSI HYDRAULIC CRUSH';
    if (arch === 'supercar_mega_race') return '🏎️ SUPERCAR DOWNHILL CUP';
    return '🔥 HIGH-ENERGY SIMULATION';
  }

  getEngagementPrompt(config, timeSec = 0) {
    // Tip #5 (Viewer Engagement & Algorithmic Signals):
    // Alternate between high-curiosity interactive question and high-trust subscriber CTA every 12 seconds
    const cycle = (timeSec || 0) % 12;
    if (cycle >= 7) {
      return '🔔 SUBSCRIBE FOR PART 2 & DAILY SHORTS! 🚀';
    }

    const arch = config.archetype || '';
    if (arch === 'country_flag_royale') return '💬 COMMENT YOUR COUNTRY TO WIN! 🇺🇸🇫🇷🇧🇷🇲🇽';
    if (arch === 'stair_tumbler_doom') return '💬 WILL IT SURVIVE STEP 100? VOTE YES / NO! 🛡️';
    if (arch === 'industrial_shredder_asmr') return '💬 WHAT TO CRUSH NEXT? COMMENT BELOW! 🧱💥';
    if (arch === 'supercar_mega_race') return '💬 COMMENT YOUR WINNING SUPERCAR! 🏎️💨';
    if (arch === 'zero_g_containment_ring') return '💬 PICK YOUR COLOR BEFORE IT SHRINKS! 🔴🔵';
    if (arch === 'singularity_orbit') return '💬 WHO ESCAPES THE BLACK HOLE? COMMENT! 🕳️⚡';
    if (arch === 'gravity_inverter_tower') return '💬 PICK YOUR SURVIVOR BEFORE THE FLIP! 🔄🏆';
    if (arch === 'anti_gravity_pinball') return '💬 CLONE (GREEN) OR VAPORIZE (RED)? VOTE! 🟢🔴';
    if (arch === 'dual_hemisphere_war') return '💬 TOP OR BOTTOM GRAVITY? PICK YOUR SIDE! ⚔️';
    if (arch === 'levitating_bridge') return '💬 WILL IT CROSS OR SHATTER? DROP YOUR VOTE! 🌉';

    return '💬 PICK YOUR SURVIVOR & SUBSCRIBE! 🔥';
  }

  drawInteractiveEngagementBar(ctx, config, timeSec, barX, barY, barW, barH = 34) {
    const prompt = this.getEngagementPrompt(config, timeSec);
    const isSubscribe = prompt.includes('SUBSCRIBE');

    ctx.save();
    const pulse = 0.5 + 0.5 * Math.sin((timeSec || 0) * 6.0);
    ctx.fillStyle = isSubscribe ? 'rgba(234, 179, 8, 0.95)' : 'rgba(225, 29, 72, 0.92)';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = isSubscribe ? '#ffd700' : '#ff0055';
    ctx.shadowBlur = 10 + 6 * pulse;
    this.roundRect(ctx, barX, barY, barW, barH, 16, true, true);

    ctx.fillStyle = isSubscribe ? '#000000' : '#ffffff';
    ctx.font = '900 17px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowBlur = 0;
    ctx.fillText(prompt, barX + barW / 2, barY + barH / 2);
    ctx.restore();
  }

  drawFormattedLine(ctx, line, centerY, maxWidth, fontSize, strokeWidth = 6) {
    const words = line.split(' ');
    ctx.font = `900 ${fontSize}px Impact, "Montserrat Black", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    const spaceW = ctx.measureText(' ').width;
    const wordMetrics = words.map(w => ({ word: w, width: ctx.measureText(w).width }));
    const totalW = wordMetrics.reduce((sum, m) => sum + m.width, 0) + (words.length - 1) * spaceW;

    let startX = (this.width - totalW) / 2;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < wordMetrics.length; i++) {
      const { word, width } = wordMetrics[i];
      const color = this.getWordColor(word);

      // Heavy dark stroke for high readability on any background
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.95)';
      ctx.lineWidth = strokeWidth;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
      ctx.shadowBlur = 10;
      ctx.strokeText(word, startX, centerY);

      // Fill with vibrant keyword highlight
      ctx.fillStyle = color;
      ctx.fillText(word, startX, centerY);

      startX += width + spaceW;
    }
  }

  drawEyeTrackingArrow(ctx, targetSphere, timeSec) {
    if (!targetSphere || !targetSphere.x || !targetSphere.y) return;
    const x = Math.max(160, Math.min(this.width - 160, targetSphere.x));
    const y = Math.max(260, Math.min(this.height - 380, targetSphere.y));

    const bounce = Math.sin(timeSec * 14.0) * 8;
    const arrowTipY = y - 24 + bounce;
    const arrowBaseY = arrowTipY - 26;

    ctx.save();
    // 1. Pulsing Neon Yellow Arrow
    ctx.shadowColor = '#ffe600';
    ctx.shadowBlur = 20;
    ctx.fillStyle = '#ffe600';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 3.5;

    ctx.beginPath();
    ctx.moveTo(x, arrowTipY);
    ctx.lineTo(x - 18, arrowBaseY);
    ctx.lineTo(x - 7, arrowBaseY);
    ctx.lineTo(x - 7, arrowBaseY - 14);
    ctx.lineTo(x + 7, arrowBaseY - 14);
    ctx.lineTo(x + 7, arrowBaseY);
    ctx.lineTo(x + 18, arrowBaseY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 2. High-Dopamine Callout Badge: "WATCH THIS ONE 👀"
    const badgeW = 270;
    const badgeH = 44;
    const badgeX = x - badgeW / 2;
    const badgeY = arrowBaseY - 18 - badgeH;

    ctx.fillStyle = '#ffe600';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
    ctx.shadowBlur = 14;
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 3.5;
    this.roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 14, true, true);

    ctx.fillStyle = '#000000';
    ctx.font = '900 21px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('WATCH THIS ONE 👀', x, badgeY + badgeH / 2 + 1);

    ctx.restore();
  }

  render(state) {
    const {
      config,
      timeSec,
      nextFlipTime,
      nextFlipProgress,
      activeContenders,
      allContenders,
      showSponsorCallout,
      epicFlash,
      activeConcept,
      targetSphereScreen
    } = state;

    const frameIndex = state.frameIndex ?? Math.round(timeSec * 60);
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    // ==========================================
    // 1. TOP SAFE ZONE VIGNETTE
    // ==========================================
    const topGrad = ctx.createLinearGradient(0, 0, 0, 420);
    topGrad.addColorStop(0, 'rgba(0,0,0,0.92)');
    topGrad.addColorStop(0.75, 'rgba(0,0,0,0.55)');
    topGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, this.width, 420);

    // ==========================================
    // 1B. BEST OF 3 TOURNAMENT ROUND TRACKER (TikTok Monetized Mode: 62.0s)
    // ==========================================
    const isTikTokMonetized = config.target === 'tiktok-monetized' || state.isTikTokMonetized || config.tiktokMonetized || timeSec > 35.0;
    if (isTikTokMonetized) {
      const roundNum = timeSec < 20.0 ? 1 : (timeSec < 40.0 ? 2 : 3);
      const isFinal = roundNum === 3;
      const roundTitle = isFinal ? '🏆 BEST OF 3 TOURNAMENT • FINAL ROUND 3/3 ⚡' : `🏆 BEST OF 3 TOURNAMENT • ROUND ${roundNum} OF 3`;

      const tW = 720;
      const tH = 40;
      const tX = (this.width - tW) / 2;
      const tY = 125;

      ctx.save();
      ctx.fillStyle = isFinal ? 'rgba(225, 29, 72, 0.94)' : 'rgba(15, 23, 42, 0.92)';
      ctx.strokeStyle = isFinal ? '#ffd700' : (config.hook_card_color || config.color_palette?.primary_neon || '#00f3ff');
      ctx.lineWidth = 2.5;
      ctx.shadowColor = isFinal ? '#ffd700' : '#00f3ff';
      ctx.shadowBlur = 14;
      this.roundRect(ctx, tX, tY, tW, tH, 14, true, true);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 17px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(roundTitle, this.width / 2, tY + tH / 2);

      // Indicator dots: [●] [○] [○]
      const dotStartX = tX + tW - 100;
      for (let d = 1; d <= 3; d++) {
        const dotActive = d <= roundNum;
        ctx.beginPath();
        ctx.arc(dotStartX + (d - 1) * 24, tY + tH / 2, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = dotActive ? '#ffd700' : 'rgba(255, 255, 255, 0.25)';
        ctx.fill();
      }
      ctx.restore();
    }

    // ==========================================
    // 2. "0.4-SECOND CENTER POP HOOK" SYSTEM
    // (0.0s-1.25s Center 88px Pop -> 1.25s-1.58s Smooth Docking to Top HUD)
    // ==========================================
    let bannerY, fontSize, hookScale, strokeWidth;
    const targetTopY = 190;
    const centerScreenY = 920;

    if (frameIndex <= 70) {
      // Phase A: Giant 88px Center Pop Hook (Frames 0 to 70 / 0.0s to 1.16s)
      bannerY = centerScreenY;
      fontSize = 84;
      strokeWidth = 10;
      // Elastic bounce entrance on frames 0-20 (scale 1.4 -> 1.0)
      hookScale = frameIndex < 20 ? (1.0 + 0.40 * Math.cos((frameIndex / 20) * Math.PI * 0.5)) : 1.0;
    } else if (frameIndex < 95) {
      // Phase B: Smooth Cubic Interpolation from Center to Top HUD (Frames 70 to 95 / 1.16s to 1.58s)
      const p = (frameIndex - 70) / 25;
      const ease = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      bannerY = centerScreenY + (targetTopY - centerScreenY) * ease;
      fontSize = Math.round(84 + (42 - 84) * ease);
      strokeWidth = Math.round(10 + (6 - 10) * ease);
      hookScale = 1.0;
    } else {
      // Phase C: Docked Top Compact HUD Pill (Frames 95+)
      bannerY = targetTopY;
      fontSize = 42;
      strokeWidth = 6;
      hookScale = 1.0;
    }

    const bannerW = 920;
    const bannerX = (this.width - bannerW) / 2;
    const maxWidth = 860;

    ctx.font = `900 ${fontSize}px Impact, "Montserrat Black", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    while (fontSize > 32) {
      const words = config.hook_text.split(' ');
      const widestWord = Math.max(...words.map(w => ctx.measureText(w).width));
      if (widestWord > maxWidth) {
        fontSize -= 2;
        ctx.font = `900 ${fontSize}px Impact, "Montserrat Black", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
      } else {
        break;
      }
    }

    const lineHeight = fontSize + (fontSize > 60 ? 16 : 12);
    const lines = this.wrapText(ctx, config.hook_text, this.width / 2, bannerY, maxWidth, lineHeight);
    const numLines = Math.max(1, lines.length);
    const showTag = frameIndex >= 85;
    const bannerH = (showTag ? 46 : 24) + numLines * lineHeight + (fontSize > 60 ? 32 : 18);

    ctx.save();
    const centerX = this.width / 2;
    const centerY = bannerY + bannerH / 2;
    ctx.translate(centerX, centerY);
    ctx.scale(hookScale, hookScale);
    ctx.translate(-centerX, -centerY);

    // High-contrast Card Background with Pulsing Neon Glow
    const pulse = 0.5 + 0.5 * Math.sin(timeSec * 8.0);
    const hookCardCol = config.hook_card_color || config.hookCardColor || config.color_palette.primary_neon;
    ctx.fillStyle = 'rgba(8, 12, 24, 0.96)';
    ctx.shadowColor = hookCardCol;
    ctx.shadowBlur = (fontSize > 60 ? 36 : 18) + 14 * pulse;
    ctx.strokeStyle = hookCardCol;
    ctx.lineWidth = fontSize > 60 ? 5.0 : 3.5;
    this.roundRect(ctx, bannerX, bannerY, bannerW, bannerH, 24, true, true);

    // Top Multi-Neon Accent Strip
    const accentGrad = ctx.createLinearGradient(bannerX, 0, bannerX + bannerW, 0);
    accentGrad.addColorStop(0, config.color_palette.primary_neon);
    accentGrad.addColorStop(0.5, '#ffffff');
    accentGrad.addColorStop(1, config.color_palette.secondary_neon || '#00f3ff');
    ctx.fillStyle = accentGrad;
    ctx.fillRect(bannerX + 24, bannerY + 2, bannerW - 48, fontSize > 60 ? 5 : 3.5);

    // Curiosity Category Micro-Pill Tag (shown when docked or docking)
    if (showTag) {
      const tagText = this.getCategoryTag(config);
      const tagY = bannerY + 14;
      ctx.save();
      ctx.font = '900 15px -apple-system, sans-serif';
      const tagW = ctx.measureText(tagText).width + 36;
      const tagH = 26;
      const tagX = (this.width - tagW) / 2;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
      ctx.strokeStyle = config.color_palette.primary_neon;
      ctx.lineWidth = 1.5;
      this.roundRect(ctx, tagX, tagY, tagW, tagH, 13, true, true);

      // Pulsing red recording dot
      const dotPulse = 0.5 + 0.5 * Math.sin(timeSec * 6.0);
      ctx.fillStyle = `rgba(255, 42, 85, ${0.4 + 0.6 * dotPulse})`;
      ctx.beginPath();
      ctx.arc(tagX + 16, tagY + tagH / 2, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(tagText, tagX + 26, tagY + tagH / 2);
      ctx.restore();
    }

    // Word-Level Keyword Accent Formatting
    const textBlockH = numLines * lineHeight;
    const topOffset = showTag ? 46 : (fontSize > 60 ? 16 : 12);
    const startTextY = bannerY + topOffset + (bannerH - topOffset - textBlockH) / 2 + lineHeight / 2;
    lines.forEach((line, i) => {
      this.drawFormattedLine(ctx, line, startTextY + i * lineHeight, maxWidth, fontSize, strokeWidth);
    });

    ctx.restore();

    // ==========================================
    // 2B. PULSING NEON EYE-TRACKING ARROW ("WATCH THIS ONE 👀")
    // Active for frames 0 to 108 (0.0s to 1.80s)
    // ==========================================
    if (frameIndex < 108 && targetSphereScreen) {
      this.drawEyeTrackingArrow(ctx, targetSphereScreen, timeSec);
    }

    // ==========================================
    // 3. CONCEPT-SPECIFIC TELEMETRY & HUD
    // ==========================================
    const arch = config.archetype;

    if (arch === 'stair_tumbler_doom' && activeConcept) {
      // 3A. STAIR TUMBLER HUD
      const barY = bannerY + bannerH + 18;
      const barW = 760;
      const barH = 22;
      const barX = (this.width - barW) / 2;

      // Step Progress Bar
      ctx.save();
      ctx.fillStyle = 'rgba(16, 22, 38, 0.88)';
      ctx.strokeStyle = '#ffe600';
      ctx.lineWidth = 2.5;
      this.roundRect(ctx, barX, barY, barW, barH, 10, true, true);

      const stepProgress = Math.min(1.0, activeConcept.currentStep / activeConcept.totalSteps);
      const fillW = Math.max(12, barW * stepProgress);
      const fillGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      fillGrad.addColorStop(0, '#ffd700');
      fillGrad.addColorStop(1, '#ff0055');
      ctx.fillStyle = fillGrad;
      this.roundRect(ctx, barX, barY, fillW, barH, 10, true, false);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`STEP ${activeConcept.currentStep} / ${activeConcept.totalSteps} ⚡`, this.width / 2, barY + barH + 16);
      ctx.restore();

      // Top-Right Health & Speed Telemetry
      const telW = 280;
      const telX = this.width - telW - 32;
      const telY = barY + barH + 42;
      ctx.save();
      ctx.fillStyle = 'rgba(8, 12, 22, 0.92)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.lineWidth = 2;
      ctx.translate(telX + telW, telY); ctx.scale(1.5, 1.5); ctx.translate(-(telX + telW), -telY); // phone-readable
      this.roundRect(ctx, telX, telY, telW, 96, 14, true, true);

      // Integrity Bar
      ctx.fillStyle = '#94a3b8';
      ctx.font = '800 13px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('VAULT INTEGRITY:', telX + 16, telY + 24);

      ctx.fillStyle = activeConcept.integrity > 50 ? '#22c55e' : '#ef4444';
      ctx.font = '900 15px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`${activeConcept.integrity}%`, telX + telW - 16, telY + 24);

      // Speed
      ctx.fillStyle = '#94a3b8';
      ctx.font = '800 13px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('DOWNWARD SPEED:', telX + 16, telY + 68);

      ctx.fillStyle = '#00f3ff';
      ctx.font = '900 18px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`${activeConcept.safe?.speedKmH || 0} KM/H`, telX + telW - 16, telY + 68);
      ctx.restore();

      // Universal Interactive Engagement Callout (Tip #5)
      this.drawInteractiveEngagementBar(ctx, config, timeSec, 32, telY, this.width - telW - 88, 36);

    } else if (arch === 'country_flag_royale' && activeConcept) {
      // 3B. COUNTRY BATTLE ROYALE HUD
      const barY = bannerY + bannerH + 18;
      const barW = 760;
      const barH = 34;
      const barX = (this.width - barW) / 2;

      // Interactive Ballot & Engagement Callout (Tip #5)
      this.drawInteractiveEngagementBar(ctx, config, timeSec, barX, barY, barW, barH);

      // Top-Right Elimination Killfeed
      const kfW = 260;
      const kfX = this.width - kfW - 32;
      const kfY = barY + barH + 24;
      const aliveCount = activeConcept.countries.filter(c => c.isAlive).length;

      ctx.save();
      ctx.fillStyle = 'rgba(8, 12, 22, 0.92)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.lineWidth = 2;
      ctx.translate(kfX + kfW, kfY); ctx.scale(1.5, 1.5); ctx.translate(-(kfX + kfW), -kfY); // phone-readable
      this.roundRect(ctx, kfX, kfY, kfW, 46 + (activeConcept.eliminatedFeed?.length || 0) * 26, 14, true, true);

      ctx.fillStyle = '#ffd700';
      ctx.font = '900 14px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`ALIVE: ${aliveCount} / ${activeConcept.countries.length} 🌍`, kfX + 16, kfY + 24);

      (activeConcept.eliminatedFeed || []).forEach((msg, idx) => {
        ctx.fillStyle = '#f87171';
        ctx.font = '800 13px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(msg, kfX + 16, kfY + 50 + idx * 26);
      });
      ctx.restore();

    } else if (arch === 'industrial_shredder_asmr' && activeConcept) {
      // 3C. INDUSTRIAL SHREDDER HUD
      const barY = bannerY + bannerH + 18;
      const barW = 760;
      const barH = 22;
      const barX = (this.width - barW) / 2;

      // Pressure Bar
      ctx.save();
      ctx.fillStyle = 'rgba(16, 22, 38, 0.88)';
      ctx.strokeStyle = '#00f3ff';
      ctx.lineWidth = 2;
      this.roundRect(ctx, barX, barY, barW, barH, 10, true, true);

      const psiRatio = Math.min(1.0, (activeConcept.pressurePsi - 6000) / 16000);
      const fillW = Math.max(12, barW * psiRatio);
      ctx.fillStyle = psiRatio > 0.75 ? '#ff0055' : '#00f3ff';
      this.roundRect(ctx, barX, barY, fillW, barH, 10, true, false);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 19px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`HYDRAULIC FORCE: ${activeConcept.pressurePsi.toLocaleString()} PSI 💥`, this.width / 2, barY + barH + 18);
      ctx.restore();

      // Top-Right Telemetry
      const telW = 260;
      const telX = this.width - telW - 32;
      const telY = barY + barH + 46;
      ctx.save();
      ctx.fillStyle = 'rgba(8, 12, 22, 0.92)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.lineWidth = 2;
      ctx.translate(telX + telW, telY); ctx.scale(1.5, 1.5); ctx.translate(-(telX + telW), -telY); // phone-readable
      this.roundRect(ctx, telX, telY, telW, 76, 14, true, true);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '800 13px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('CRUSHED PIECES:', telX + 16, telY + 28);

      ctx.fillStyle = '#ffd700';
      ctx.font = '900 20px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`${activeConcept.crushedCount}`, telX + telW - 16, telY + 28);

      ctx.fillStyle = '#22c55e';
      ctx.font = '800 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('● ASMR SOUND: ACTIVE', telX + telW / 2, telY + 56);
      ctx.restore();

      // Universal Interactive Engagement Callout (Tip #5)
      this.drawInteractiveEngagementBar(ctx, config, timeSec, 32, telY, this.width - telW - 88, 36);

    } else if (arch === 'supercar_mega_race' && activeConcept) {
      // 3D. SUPERCAR MEGA RACE HUD
      ctx.save();
      const aliveCars = (activeConcept.cars || []).filter(c => c.isAlive);
      const sorted = [...aliveCars].sort((a, b) => b.body.translation().z - a.body.translation().z);
      const leader = sorted[0];

      // Telemetry Box (Top Right)
      const telW = 260;
      const telH = 88;
      const telX = this.width - telW - 24;
      const telY = 280;

      ctx.fillStyle = 'rgba(10, 15, 30, 0.88)';
      ctx.strokeStyle = '#00f3ff';
      ctx.lineWidth = 2;
      this.roundRect(ctx, telX, telY, telW, telH, 14, true, true);

      ctx.font = 'bold 18px -apple-system, sans-serif';
      ctx.fillStyle = '#94a3b8';
      ctx.textAlign = 'left';
      ctx.fillText('LEADER:', telX + 16, telY + 30);
      ctx.fillStyle = '#ffd700';
      ctx.textAlign = 'right';
      ctx.fillText(leader ? `${leader.emoji} ${leader.code}` : 'RACE', telX + telW - 16, telY + 30);

      ctx.fillStyle = '#94a3b8';
      ctx.textAlign = 'left';
      ctx.fillText('SPEED:', telX + 16, telY + 66);
      ctx.fillStyle = '#00f3ff';
      ctx.textAlign = 'right';
      ctx.fillText(leader ? `${leader.speedKmh} KM/H` : '0 KM/H', telX + telW - 16, telY + 66);

      // Racers Alive Pill
      const kfW = 200;
      const kfH = 40;
      const kfX = 24;
      const kfY = 280;
      ctx.fillStyle = 'rgba(10, 15, 30, 0.88)';
      ctx.strokeStyle = '#00f3ff';
      ctx.lineWidth = 2;
      this.roundRect(ctx, kfX, kfY, kfW, kfH, 12, true, true);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 18px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`RACERS: ${aliveCars.length} / 24 🏎️`, kfX + kfW / 2, kfY + 26);

      ctx.restore();

      // Universal Interactive Engagement Callout (Tip #5)
      const callW = 760;
      this.drawInteractiveEngagementBar(ctx, config, timeSec, (this.width - callW) / 2, 380, callW, 36);

    } else {
      // Default: Original Leaderboard & Flip Countdown
      const barY = bannerY + bannerH + 18;
      const barW = 760;
      const barH = 20;
      const barX = (this.width - barW) / 2;

      ctx.save();
      ctx.fillStyle = 'rgba(16, 22, 38, 0.88)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.lineWidth = 2;
      this.roundRect(ctx, barX, barY, barW, barH, 10, true, true);

      const fillW = Math.max(0, Math.min(barW, barW * (1.0 - nextFlipProgress)));
      const fillGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      fillGrad.addColorStop(0, config.color_palette.secondary_neon || '#00f3ff');
      fillGrad.addColorStop(1, config.color_palette.primary_neon);
      ctx.fillStyle = fillGrad;
      ctx.shadowColor = config.color_palette.primary_neon;
      ctx.shadowBlur = 12;
      this.roundRect(ctx, barX, barY, fillW, barH, 10, true, false);

      const timeRemaining = Math.max(0, nextFlipTime - timeSec).toFixed(1);
      ctx.shadowBlur = 8;
      ctx.shadowColor = '#000000';
      ctx.font = '800 19px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const countdownLabel = nextFlipTime < 999 
        ? `GRAVITY SHIFT IN ${timeRemaining}s ⚡`
        : `STABILIZED ZONE 🌀`;
      ctx.fillText(countdownLabel, this.width / 2, barY + barH + 7);
      ctx.restore();

      const lbW = 310;
      const lbX = this.width - lbW - 32;
      const lbY = barY + barH + 38;

      // Universal Interactive Engagement Callout (Tip #5)
      const callW = this.width - lbW - 88;
      this.drawInteractiveEngagementBar(ctx, config, timeSec, 32, lbY, callW, 36);

      const maxShow = Math.min(8, allContenders.length);

      let topScorer = allContenders[0];
      allContenders.forEach(c => {
        if ((c.score || 0) > (topScorer?.score || 0)) topScorer = c;
      });

      ctx.save();
      ctx.fillStyle = 'rgba(8, 12, 22, 0.90)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 2;
      this.roundRect(ctx, lbX, lbY, lbW, 46 + maxShow * 32, 16, true, true);

      ctx.fillStyle = config.color_palette.primary_neon;
      ctx.font = '900 14px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`ALIVE: ${activeContenders.length} / ${allContenders.length}`, lbX + 16, lbY + 22);

      ctx.textAlign = 'right';
      ctx.font = '900 14px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillStyle = '#ffd700';
      ctx.fillText(`TOP: ${(topScorer?.score || 0).toLocaleString()} PTS 🏆`, lbX + lbW - 14, lbY + 22);

      allContenders.slice(0, maxShow).forEach((c, idx) => {
        const rowY = lbY + 44 + idx * 31;
        const isAlive = activeContenders.some(ac => ac.id === c.id);
        const isFlashing = (c.scoreFlashTimer && c.scoreFlashTimer > 0);
        const flashAlpha = isFlashing ? (c.scoreFlashTimer / 18) : 0;

        if (isFlashing) {
          ctx.save();
          ctx.fillStyle = `rgba(0, 243, 255, ${flashAlpha * 0.35})`;
          ctx.strokeStyle = `rgba(255, 230, 0, ${flashAlpha * 0.9})`;
          ctx.lineWidth = 2;
          ctx.shadowColor = '#ffe600';
          ctx.shadowBlur = 14 * flashAlpha;
          this.roundRect(ctx, lbX + 8, rowY - 2, lbW - 16, 27, 8, true, true);
          ctx.restore();
        }

        ctx.beginPath();
        ctx.arc(lbX + 22, rowY + 11, 7, 0, Math.PI * 2);
        ctx.fillStyle = isAlive ? c.color : '#475569';
        ctx.fill();

        ctx.fillStyle = isAlive ? '#f8fafc' : '#64748b';
        ctx.font = isAlive ? '700 14px sans-serif' : '500 13px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(c.name.substring(0, 10), lbX + 38, rowY + 16);

        ctx.textAlign = 'right';
        if (isFlashing) {
          ctx.save();
          ctx.font = '900 15px -apple-system, BlinkMacSystemFont, sans-serif';
          ctx.fillStyle = '#ffe600';
          ctx.shadowColor = '#ffe600';
          ctx.shadowBlur = 12;
          ctx.fillText(`${(c.score || 0).toLocaleString()} PTS`, lbX + lbW - 14, rowY + 16);
          ctx.restore();

          if (c.lastPointsAdded) {
            ctx.save();
            ctx.font = '900 12px sans-serif';
            ctx.fillStyle = '#00ff88';
            ctx.shadowColor = '#00ff88';
            ctx.shadowBlur = 8;
            ctx.fillText(`+${c.lastPointsAdded}`, lbX + lbW - 88, rowY + 16);
            ctx.restore();
          }
        } else {
          ctx.font = isAlive ? '800 13px -apple-system, BlinkMacSystemFont, sans-serif' : '600 12px sans-serif';
          ctx.fillStyle = isAlive ? (config.color_palette.primary_neon || '#00f3ff') : '#ef4444';
          const label = isAlive ? `${(c.score || 0).toLocaleString()} PTS` : 'OUT';
          ctx.fillText(label, lbX + lbW - 14, rowY + 16);
        }
      });
      ctx.restore();
    }

    // ==========================================
    // 5. EPIC CENTER-SCREEN COMBO & WINNER BANNER
    // ==========================================
    if (window.matchState === 'FINISHED' && window.winningContender) {
      const winW = 860;
      const winH = 100;
      const winX = (this.width - winW) / 2;
      const winY = this.height * 0.44;

      ctx.save();
      ctx.fillStyle = 'rgba(8, 12, 28, 0.96)';
      ctx.strokeStyle = '#ffd700';
      ctx.lineWidth = 5;
      ctx.shadowColor = '#ffd700';
      ctx.shadowBlur = 35;
      this.roundRect(ctx, winX, winY, winW, winH, 24, true, true);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 36px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const winName = (window.winningContender.name || 'CHAMPION').toUpperCase();
      const winEmoji = window.winningContender.emoji ? `${window.winningContender.emoji} ` : '';
      ctx.fillText(`🏆 ${winEmoji}${winName} WINS! 🏆`, this.width / 2, winY + winH / 2);
      ctx.restore();
    } else if (epicFlash && epicFlash.timer > 0) {
      const progress = epicFlash.timer / (epicFlash.maxTimer || 24);
      const alpha = Math.min(1.0, progress * 1.5);
      const scale = 1.0 + (1.0 - progress) * 0.35; // Elastic scale pop

      ctx.save();
      ctx.translate(this.width / 2, this.height * 0.48);
      ctx.scale(scale, scale);

      // Glowing Center Pill
      const fW = 680;
      const fH = 80;
      ctx.fillStyle = 'rgba(8, 12, 28, 0.94)';
      ctx.strokeStyle = epicFlash.color || '#ffe600';
      ctx.lineWidth = 4;
      ctx.shadowColor = epicFlash.color || '#ffe600';
      ctx.shadowBlur = 28 * alpha;
      this.roundRect(ctx, -fW / 2, -fH / 2, fW, fH, 20, true, true);

      // Flash Text
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 32px "Impact", -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = epicFlash.color || '#ffe600';
      ctx.shadowBlur = 16;
      ctx.fillText(epicFlash.text, 0, 0);

      ctx.restore();
    }

    // ==========================================
    // 6. SPONSOR CALLOUT PILL (At 25s mark)
    // ==========================================
    if (showSponsorCallout) {
      ctx.save();
      const spY = this.height - 190;
      const spW = 720;
      const spH = 68;
      const spX = (this.width - spW) / 2;

      ctx.fillStyle = 'rgba(10, 15, 30, 0.94)';
      ctx.strokeStyle = config.color_palette.secondary_neon || '#00f3ff';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = config.color_palette.secondary_neon || '#00f3ff';
      ctx.shadowBlur = 18;
      this.roundRect(ctx, spX, spY, spW, spH, 18, true, true);

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 21px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowBlur = 8;
      ctx.fillText(config.billboard_slot, this.width / 2, spY + spH / 2);
      ctx.restore();
    }
  }

  roundRect(ctx, x, y, w, h, r, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    if (fill) ctx.fill();
    if (stroke) ctx.stroke();
  }
}
