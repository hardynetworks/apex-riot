// Player camera cards, like the seats in Low Tide: live picture, name, mic state, and a green ring while talking.
// One card is used everywhere that person shows up: over their kart, down the side of the screen and in the garage.
import * as THREE from 'three';
export const W = 320, H = 250, PIC = 204;
export class Card {
  constructor(p) { this.p = p; this.c = document.createElement('canvas'); this.c.width = W; this.c.height = H; this.x = this.c.getContext('2d'); this.mic = false; this.talking = false; this.video = null; this.self = false; this.place = 0; this.gone = false; this.face = new Image(); this.face.src = p.avatar; this.key = ''; this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; }
  avatar(src) { if (this.p.avatar !== src) { this.p.avatar = src; this.face.src = src; } }
  // s: { video, mic, talking, self, gone }
  set(s) { Object.assign(this, s); }
  draw() {
    const v = this.video, live = v && v.readyState >= 2 && v.videoWidth > 0, p = this.p, key = [this.mic, this.talking, this.place, p.name, p.color, this.gone, this.face.complete, p.avatar.length].join();
    if (!live && key === this.key) return; this.key = live ? '' : key;
    const x = this.x, F = '600 26px Kanit,sans-serif'; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H); x.save(); x.beginPath(); x.roundRect(0, 0, W, H, 20); x.clip(); x.fillStyle = '#17191d'; x.fillRect(0, 0, W, H);
    if (live) { const s = Math.max(W / v.videoWidth, PIC / v.videoHeight), w = v.videoWidth * s, h = v.videoHeight * s; x.save(); x.beginPath(); x.rect(0, 0, W, PIC); x.clip(); if (this.self) { x.translate(W, 0); x.scale(-1, 1); } x.drawImage(v, (W - w) / 2, (PIC - h) / 2, w, h); x.restore(); }
    else { const g = x.createLinearGradient(0, 0, 0, PIC); g.addColorStop(0, '#3a3331'); g.addColorStop(1, '#1d1a1a'); x.fillStyle = g; x.fillRect(0, 0, W, PIC); x.save(); x.beginPath(); x.arc(W / 2, 94, 62, 0, 7); x.fillStyle = p.color; x.fill(); x.clip(); if (this.face.complete && this.face.naturalWidth) x.drawImage(this.face, W / 2 - 62, 32, 124, 124); x.restore(); if (this.gone) { x.fillStyle = '#ffd21f'; x.font = '600 21px Kanit,sans-serif'; x.textAlign = 'center'; x.fillText('Reconnecting', W / 2, 188); } }
    x.fillStyle = 'rgba(12,13,16,.9)'; x.fillRect(0, PIC, W, 46); x.textAlign = 'left'; let tx = 18; if (this.place) { x.fillStyle = p.color; x.beginPath(); x.roundRect(12, H - 38, 40, 30, 8); x.fill(); x.fillStyle = '#14161a'; x.font = '700 24px Kanit,sans-serif'; x.textAlign = 'center'; x.fillText(this.place, 32, H - 14); x.textAlign = 'left'; tx = 62; }
    x.fillStyle = '#fff'; x.font = F; x.save(); x.beginPath(); x.rect(tx, PIC, W - tx - 58, 46); x.clip(); x.fillText(p.name, tx, H - 14); x.restore();
    // microphone: green when open, crossed out when off
    x.save(); x.translate(W - 34, H - 24); x.strokeStyle = this.mic ? '#6fe39b' : '#ff7a5c'; x.lineWidth = 3; x.lineCap = 'round'; x.beginPath(); x.roundRect(-5, -13, 10, 17, 5); x.moveTo(-10, -1); x.arc(0, -1, 10, Math.PI, 0, true); x.moveTo(0, 9); x.lineTo(0, 13); if (!this.mic) { x.moveTo(-13, -13); x.lineTo(13, 12); } x.stroke(); x.restore(); x.restore();
    x.lineWidth = this.talking ? 13 : 7; x.strokeStyle = this.talking ? '#35d873' : p.color; x.beginPath(); x.roundRect(4, 4, W - 8, H - 8, 18); x.stroke(); this.tex.needsUpdate = true;
  }
  dispose() { this.tex.dispose(); this.video = null; }
}
