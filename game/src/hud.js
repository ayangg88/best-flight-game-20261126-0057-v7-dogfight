// 2D HUD over the 3D view: compass strip, lit instrument dials (airspeed, altitude),
// throttle / ammo / fuel / damage bars, target reticle with lead indicator, messages.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createHud(canvas) {
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0;

  function resize(w, h) {
    W = w; H = h;
    canvas.width = w; canvas.height = h;
  }

  function dial(cx, cy, r, label, value, max, unit, color) {
    ctx.save();
    ctx.translate(cx, cy);
    // Lit brass-rimmed dial.
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(12,14,18,0.82)'; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#8a6a3a'; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r - 5, 0, Math.PI * 2);
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,220,150,0.5)'; ctx.stroke();
    // Ticks.
    ctx.strokeStyle = '#e8d9a8'; ctx.lineWidth = 1.5;
    for (let i = 0; i <= 10; i += 1) {
      const a = (-225 + i * 27) * Math.PI / 180;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (r - 8), Math.sin(a) * (r - 8));
      ctx.lineTo(Math.cos(a) * (r - 16), Math.sin(a) * (r - 16));
      ctx.stroke();
    }
    const frac = clamp(value / max, 0, 1);
    const na = (-225 + frac * 270) * Math.PI / 180;
    ctx.strokeStyle = color; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(na) * (r - 18), Math.sin(na) * (r - 18)); ctx.stroke();
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(String(Math.round(value)), 0, r * 0.42);
    ctx.font = '11px Georgia, serif'; ctx.fillStyle = '#cbb27a';
    ctx.fillText(label, 0, -r * 0.52);
    ctx.fillText(unit, 0, r * 0.62);
    ctx.restore();
  }

  function bar(x, y, w, h, frac, color, label, text) {
    ctx.save();
    ctx.fillStyle = 'rgba(10,12,16,0.75)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x + 2, y + 2, (w - 4) * clamp(frac, 0, 1), h - 4);
    ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 12px Georgia, serif'; ctx.textAlign = 'left';
    ctx.fillText(label, x, y - 5);
    if (text) {
      ctx.textAlign = 'right';
      ctx.fillText(text, x + w, y - 5);
    }
    ctx.restore();
  }

  function compass(heading) {
    const cw = 340, ch = 30, cx = W / 2, cy = 34;
    ctx.save();
    ctx.fillStyle = 'rgba(10,12,16,0.7)';
    ctx.fillRect(cx - cw / 2, cy - ch / 2, cw, ch);
    ctx.strokeStyle = '#8a6a3a'; ctx.strokeRect(cx - cw / 2, cy - ch / 2, cw, ch);
    ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
    const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
    for (let d = -120; d <= 120; d += 15) {
      const h = (heading + d + 360) % 360;
      const x = cx + (d / 120) * (cw / 2 - 14);
      const major = h % 45 === 0;
      ctx.strokeStyle = major ? '#ffe9b0' : '#8a7a55';
      ctx.beginPath(); ctx.moveTo(x, cy + 8); ctx.lineTo(x, cy + (major ? -4 : 2)); ctx.stroke();
      if (major) {
        ctx.fillStyle = '#ffe9b0';
        ctx.fillText(names[h] ?? String(h), x, cy - 6);
      }
    }
    // Centre caret.
    ctx.fillStyle = '#ff5a3a';
    ctx.beginPath(); ctx.moveTo(cx - 6, cy - ch / 2); ctx.lineTo(cx + 6, cy - ch / 2); ctx.lineTo(cx, cy - ch / 2 + 9); ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillText(`${String(Math.round(heading)).padStart(3, '0')}°`, cx, cy + ch / 2 + 16);
    ctx.restore();
  }

  function draw(sim, camera, screen, sunDir, time) {
    ctx.clearRect(0, 0, W, H);
    const p = sim.player;
    const st = sim.state;
    if (screen === 'play' || screen === 'paused' || screen === 'won' || screen === 'lost') {
      // Sun glare when looking toward the dawn sun.
      const camFwd = new window.THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      const glare = Math.max(0, camFwd.dot(sunDir));
      if (glare > 0.82) {
        const g = ctx.createRadialGradient(W / 2, H * 0.42, 10, W / 2, H * 0.42, 420);
        g.addColorStop(0, `rgba(255,220,150,${(glare - 0.82) * 2.4})`);
        g.addColorStop(1, 'rgba(255,220,150,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }
      compass(sim.heading);
      // Top-left: wave + kills.
      ctx.save();
      ctx.fillStyle = 'rgba(10,12,16,0.7)';
      ctx.fillRect(14, 14, 210, 58);
      ctx.strokeStyle = '#8a6a3a'; ctx.strokeRect(14, 14, 210, 58);
      ctx.fillStyle = '#ffe9b0'; ctx.textAlign = 'left';
      ctx.font = 'bold 16px Georgia, serif';
      ctx.fillText(st.wave === 0 ? 'SKY DUEL' : `WAVE ${st.wave} / 2`, 26, 38);
      ctx.font = '14px Georgia, serif'; ctx.fillStyle = '#ffb35c';
      ctx.fillText(`KILLS ${st.kills} / 12    BANDITS ${st.enemies.length}`, 26, 60);
      ctx.restore();
      // Top-right: nearest bandit range.
      const lead = sim.leadTarget();
      if (lead) {
        ctx.save();
        ctx.fillStyle = 'rgba(10,12,16,0.7)';
        ctx.fillRect(W - 224, 14, 210, 58);
        ctx.strokeStyle = '#8a6a3a'; ctx.strokeRect(W - 224, 14, 210, 58);
        ctx.fillStyle = '#ff8a6a'; ctx.textAlign = 'left';
        ctx.font = 'bold 16px Georgia, serif';
        ctx.fillText(lead.enemy.ace ? 'ACE ON YOUR TAIL!' : 'BANDIT IN RANGE', W - 212, 38);
        ctx.fillStyle = '#ffe9b0'; ctx.font = '14px Georgia, serif';
        ctx.fillText(`RANGE ${Math.round(lead.dist)} m`, W - 212, 60);
        ctx.restore();
      }
      // Centre reticle + lead indicator.
      const cx = W / 2, cy = H / 2;
      ctx.save();
      ctx.strokeStyle = 'rgba(255,232,176,0.9)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, 22, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 34, cy); ctx.lineTo(cx - 24, cy);
      ctx.moveTo(cx + 24, cy); ctx.lineTo(cx + 34, cy);
      ctx.moveTo(cx, cy - 34); ctx.lineTo(cx, cy - 24);
      ctx.moveTo(cx, cy + 24); ctx.lineTo(cx, cy + 34);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, 2.5, 0, Math.PI * 2); ctx.fillStyle = '#ff5a3a'; ctx.fill();
      if (lead) {
        const v = lead.aim.clone().project(camera);
        if (v.z < 1) {
          const lx = (v.x * 0.5 + 0.5) * W;
          const ly = (-v.y * 0.5 + 0.5) * H;
          ctx.strokeStyle = '#ff5a3a'; ctx.lineWidth = 2;
          const s = 13;
          ctx.beginPath();
          ctx.moveTo(lx - s, ly - s); ctx.lineTo(lx + s, ly - s);
          ctx.moveTo(lx + s, ly - s); ctx.lineTo(lx + s, ly + s);
          ctx.moveTo(lx + s, ly + s); ctx.lineTo(lx - s, ly + s);
          ctx.moveTo(lx - s, ly + s); ctx.lineTo(lx - s, ly - s);
          ctx.stroke();
          ctx.fillStyle = '#ff8a6a';
          ctx.font = 'bold 12px Georgia, serif'; ctx.textAlign = 'center';
          ctx.fillText(`${Math.round(lead.dist)}m`, lx, ly - s - 6);
        }
      }
      ctx.restore();
      // Instrument panel along the bottom.
      const py = H - 108;
      ctx.fillStyle = 'rgba(8,10,14,0.72)';
      ctx.fillRect(0, py, W, 108);
      ctx.fillStyle = '#8a6a3a';
      ctx.fillRect(0, py, W, 2);
      dial(110, py + 54, 46, 'AIRSPEED', sim.speedKts, 260, 'KT', '#7fd0ff');
      dial(230, py + 54, 46, 'ALTITUDE', sim.altitudeFt, 3000, 'FT', '#ffd24a');
      // Throttle, ammo, fuel, damage.
      bar(320, py + 22, 170, 16, p.throttle, '#7fd0ff', 'THROTTLE', `${Math.round(p.throttle * 100)}%`);
      bar(320, py + 56, 170, 16, p.ammo / 600, '#ffe08a', 'AMMO', `${p.ammo}`);
      bar(520, py + 22, 170, 16, p.fuel / 420, '#8ad07f', 'FUEL', `${Math.floor(p.fuel / 60)}:${String(Math.floor(p.fuel % 60)).padStart(2, '0')}`);
      bar(520, py + 56, 170, 16, p.hp / 100, p.hp > 50 ? '#8ad07f' : p.hp > 25 ? '#ff9a3a' : '#ff5a3a', 'AIRFRAME', `${Math.round(p.hp)}%`);
      // Damage warning.
      if (p.hp <= 30 && p.hp > 0) {
        ctx.fillStyle = (Math.floor(time * 2) % 2 === 0) ? '#ff5a3a' : '#ffe9b0';
        ctx.font = 'bold 18px Georgia, serif'; ctx.textAlign = 'center';
        ctx.fillText('!! AIRFRAME CRITICAL !!', W / 2, py - 14);
      }
      if (p.fuel <= 0) {
        ctx.fillStyle = '#ff5a3a';
        ctx.font = 'bold 16px Georgia, serif'; ctx.textAlign = 'center';
        ctx.fillText('FUEL EMPTY — GLIDING', W / 2, py - 14);
      }
      // Centre message.
      if (st.message && time < st.messageUntil) {
        ctx.fillStyle = '#ffe9b0';
        ctx.font = 'bold 24px Georgia, serif'; ctx.textAlign = 'center';
        ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 8;
        ctx.fillText(st.message, W / 2, 120);
        ctx.shadowBlur = 0;
      }
      // Low-altitude warning (only while airborne).
      if (sim.altitudeFt < 150 && p.speed > 20 && p.pos.y > 6) {
        ctx.fillStyle = '#ffb35c';
        ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center';
        ctx.fillText('PULL UP — LOW ALTITUDE', W / 2, H - 130);
      }
      if (screen === 'paused') {
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#ffe9b0';
        ctx.font = 'bold 34px Georgia, serif'; ctx.textAlign = 'center';
        ctx.fillText('PAUSED', W / 2, H / 2 - 10);
        ctx.font = '16px Georgia, serif';
        ctx.fillText('P to resume', W / 2, H / 2 + 24);
      }
    }
  }

  return { resize, draw };
}
