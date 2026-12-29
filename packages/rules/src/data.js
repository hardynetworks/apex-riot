// Names, stats and rules shared by the race, the garage and the menus.
export const CC = { 50: 25, 100: 30, 150: 35, 200: 44 };
export const POINTS = [15, 12, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];

// stats: [speed, accel, weight, handling, traction, miniTurbo] 1..5
export const DRIVERS = [
  { id: 'vix', name: 'Vix', kind: 'Street fox', cls: 'Medium', stats: [3, 3, 3, 3, 3, 3], fur: '#f0762b', alt: '#fff3e2', suit: '#1f2530', trim: '#ff3d1f', ears: 'point', nose: 'snout', tail: 1 },
  { id: 'tank', name: 'Tank', kind: 'Rhino wrecker', cls: 'Heavy', stats: [5, 1, 5, 1, 2, 2], fur: '#8c96a3', alt: '#c3cad2', suit: '#c22a20', trim: '#ffd23a', ears: 'small', nose: 'horn' },
  { id: 'glitch', name: 'Glitch', kind: 'Pit robot', cls: 'Medium', stats: [3, 3, 4, 3, 3, 2], fur: '#e9edf1', alt: '#15191f', suit: '#2a6cf0', trim: '#35e0ff', ears: 'antenna', nose: 'visor' },
  { id: 'sprocket', name: 'Sprocket', kind: 'Turbo mouse', cls: 'Light', stats: [1, 5, 1, 5, 3, 4], fur: '#b9a89a', alt: '#f6cdbf', suit: '#ffc21f', trim: '#1a1a1a', ears: 'round', nose: 'tiny' },
  { id: 'croak', name: 'Croak', kind: 'Swamp drifter', cls: 'Light', stats: [2, 4, 2, 4, 5, 3], fur: '#59b83c', alt: '#e4f2b0', suit: '#6a2fc0', trim: '#c9ff3b', ears: 'eyes', nose: 'wide' },
  { id: 'duchess', name: 'Duchess', kind: 'Alley cat', cls: 'Light', stats: [2, 4, 2, 5, 3, 4], fur: '#2c2a33', alt: '#f4f0ea', suit: '#e8407f', trim: '#ffd0e1', ears: 'point', nose: 'tiny', tail: 1 },
  { id: 'tusk', name: 'Cap’n Tusk', kind: 'Harbor walrus', cls: 'Heavy', stats: [4, 1, 5, 2, 3, 2], fur: '#8a5a41', alt: '#d9b18f', suit: '#17406e', trim: '#f5f5f5', ears: 'none', nose: 'tusks' },
  { id: 'hopper', name: 'Dash', kind: 'Lucky rabbit', cls: 'Light', stats: [2, 5, 1, 4, 2, 5], fur: '#f3efe9', alt: '#f7b9c4', suit: '#12a594', trim: '#ffffff', ears: 'long', nose: 'tiny' },
  { id: 'cinder', name: 'Cinder', kind: 'Backyard dragon', cls: 'Heavy', stats: [5, 2, 4, 2, 2, 3], fur: '#d5342a', alt: '#ffcf6b', suit: '#22262e', trim: '#ff9a1f', ears: 'horns', nose: 'snout', tail: 1 },
  { id: 'bamboo', name: 'Bruno', kind: 'Panda bruiser', cls: 'Medium', stats: [4, 2, 4, 3, 3, 3], fur: '#f7f5f0', alt: '#22222a', suit: '#2f8f4e', trim: '#ffe14d', ears: 'round', nose: 'patch' },
  { id: 'nova', name: 'Nova', kind: 'Rookie pro', cls: 'Medium', stats: [3, 4, 2, 4, 3, 4], fur: '#b97a55', alt: '#3a2018', suit: '#ffffff', trim: '#ff3d1f', ears: 'none', nose: 'helmet' },
  { id: 'hoot', name: 'Prof. Hoot', kind: 'Owl engineer', cls: 'Medium', stats: [3, 3, 3, 4, 4, 3], fur: '#7a5638', alt: '#f0d9b0', suit: '#e2791c', trim: '#2b2b2b', ears: 'tuft', nose: 'beak' },
];
export const BODIES = [
  { id: 'volt', name: 'Volt GT', note: 'Balanced', mod: [0, 0, 0, 0, 0, 0], shape: 'gt' },
  { id: 'brick', name: 'Brickyard', note: 'Heavy and fast', mod: [1, -1, 1, -1, 0, -0.5], shape: 'buggy' },
  { id: 'needle', name: 'Needle', note: 'Sharp drifter', mod: [0, 0.5, -1, 1, -0.5, 1], shape: 'needle' },
  { id: 'pipe', name: 'Pipe Dream', note: 'Quick off the line', mod: [-1, 1, -0.5, 0.5, 0, 0.5], shape: 'classic' },
];
export const TIRES = [
  { id: 'street', name: 'Street', mod: [0, 0, 0, 0, 0, 0], r: 0.36, w: 0.32, hub: '#d9dde2' },
  { id: 'monster', name: 'Monster', mod: [0, -0.5, 0.5, -0.5, 1, 0], r: 0.47, w: 0.42, hub: '#ffb020' },
  { id: 'slick', name: 'Slick', mod: [1, -0.5, 0, 0, -1, 0.5], r: 0.35, w: 0.4, hub: '#ff3d1f' },
  { id: 'roller', name: 'Roller', mod: [-1, 1, -0.5, 0.5, 0, 1], r: 0.27, w: 0.3, hub: '#35e0ff' },
];
export const GLIDERS = [
  { id: 'wing', name: 'Hawk wing', mod: [0, 0, 0, 0, 0, 0], shape: 'wing', color: '#ff3d1f' },
  { id: 'chute', name: 'Parafoil', mod: [0, 0.3, -0.3, 0, 0, 0.3], shape: 'foil', color: '#ffd21f' },
  { id: 'kite', name: 'Kite', mod: [0, 0, -0.3, 0.3, 0, 0], shape: 'kite', color: '#28b7a5' },
  { id: 'jet', name: 'Jet deck', mod: [0.3, -0.3, 0.3, 0, 0, 0], shape: 'jet', color: '#e9edf1' },
];
export const STAT_NAMES = ['Top speed', 'Acceleration', 'Weight', 'Handling', 'Off-road grip', 'Mini-turbo'];
export const loadoutStats = l => { const d = DRIVERS.find(x => x.id === l.driver), b = BODIES.find(x => x.id === l.body), t = TIRES.find(x => x.id === l.tires), g = GLIDERS.find(x => x.id === l.glider);
  return d.stats.map((v, i) => Math.max(0.5, Math.min(5.5, v + b.mod[i] + t.mod[i] + g.mod[i]))); };

// Every race item from the original, renamed. n = how many uses.
export const ITEMS = {
  coin: { name: 'Coin pair', like: 'Coin', tip: 'Two coins right away. More coins, more top speed.' },
  oil: { name: 'Oil can', like: 'Banana', tip: 'Drops a slick behind you. Look back to throw it ahead.' },
  oil3: { name: 'Triple oil', like: 'Triple Bananas', n: 3, tip: 'Three cans circle you as a shield.' },
  puck: { name: 'Puck', like: 'Green Shell', tip: 'Shoots straight and bounces off walls.' },
  puck3: { name: 'Triple pucks', like: 'Triple Green Shells', n: 3, tip: 'Three pucks circle you, then fire one at a time.' },
  seek: { name: 'Seeker', like: 'Red Shell', tip: 'Chases the racer just ahead.' },
  seek3: { name: 'Triple seekers', like: 'Triple Red Shells', n: 3, tip: 'Three chasers, fired one at a time.' },
  crown: { name: 'Crown breaker', like: 'Spiny Shell', tip: 'Flies to first place and blows up.' },
  bomb: { name: 'Time bomb', like: 'Bob-omb', tip: 'Big blast after a short fuse, or on contact.' },
  nitro: { name: 'Nitro', like: 'Mushroom', tip: 'A burst of speed, even through dirt.' },
  nitro3: { name: 'Triple nitro', like: 'Triple Mushrooms', n: 3, tip: 'Three bursts of speed.' },
  gold: { name: 'Gold nitro', like: 'Golden Mushroom', tip: 'Boost as often as you can press for 7 seconds.' },
  star: { name: 'Prism core', like: 'Super Star', tip: 'Nothing can hurt you, and you knock over whoever you touch.' },
  rail: { name: 'Railshot', like: 'Bullet Bill', tip: 'Turns you into an autopilot missile.' },
  ink: { name: 'Mudslinger', like: 'Blooper', tip: 'Splatters the screen of everyone ahead.' },
  bolt: { name: 'Blackout', like: 'Lightning', tip: 'Shrinks and slows every rival, and they drop their items.' },
  flare: { name: 'Flare gun', like: 'Fire Flower', tip: 'Fire as fast as you can for a while.' },
  rang: { name: 'Rebounder', like: 'Boomerang Flower', n: 3, tip: 'Flies out and comes back. Three throws.' },
  chomp: { name: 'Snapjaw', like: 'Piranha Plant', tip: 'Bites racers and hazards ahead, with a kick of speed each time.' },
  horn: { name: 'Shockhorn', like: 'Super Horn', tip: 'Blasts everything near you. It even stops a crown breaker.' },
  rack8: { name: 'Full rack', like: 'Crazy Eight', tip: 'Eight items circle you. Use the one in front.' },
  ghost: { name: 'Ghost signal', like: 'Boo', tip: 'Go invisible and steal a rival’s item.' },
};
// chance weights by distance behind the leader (metres). First place never sees the strong stuff.
const O = 'coin oil puck horn oil3 puck3 seek rang flare bomb nitro ink chomp seek3 nitro3 ghost rack8 gold star rail crown bolt'.split(' ');
export const ODDS = [
  { d: -1, w: [28, 30, 28, 4, 6, 4] },                                             // leading
  { d: 0, w: [12, 16, 20, 3, 9, 9, 16, 6, 5, 3, 4] },
  { d: 25, w: [5, 7, 11, 3, 6, 9, 21, 9, 8, 6, 12, 2, 3, 1] },
  { d: 60, w: [0, 2, 4, 2, 2, 5, 18, 9, 9, 8, 17, 5, 6, 6, 7, 2, 1, 0, 0, 0, 2] },
  { d: 110, w: [0, 0, 0, 1, 0, 1, 9, 6, 6, 6, 15, 7, 7, 10, 17, 3, 4, 4, 4, 0, 3, 0] },
  { d: 180, w: [0, 0, 0, 0, 0, 0, 2, 2, 3, 3, 9, 5, 5, 8, 25, 2, 6, 13, 13, 3, 3, 2] },
  { d: 270, w: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 2, 2, 3, 24, 0, 4, 23, 22, 14, 1, 5] },
];
export const pickItem = (dist, rnd, ban) => { let r = ODDS[0]; for (const o of ODDS) if (dist > o.d) r = o; const w = O.map((id, i) => ban.has(id) ? 0 : r.w[i] || 0); let t = w.reduce((a, b) => a + b, 0) * rnd; for (let i = 0; i < O.length; i++) if ((t -= w[i]) < 0) return O[i]; return 'puck'; };
export const BATTLE = 'oil puck puck seek bomb nitro rang flare horn oil3 puck3 seek3 star chomp ghost'.split(' ');
