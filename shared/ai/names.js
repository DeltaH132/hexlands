const {randomInt} = require('crypto');

const names = [
  'Bolt', 'Rivet', 'Gizmo', 'Unit 7', 'Sprocket', 'Clickspring',
  'Brasscap', 'Tinwhistle', 'Coppercoil', 'Tinbolt', 'Bitty', 'Toggle',
  'Piston', 'Socket', 'Gearbox', 'Clicker', 'Springpin', 'Dynamo',
  'Tinker', 'Coglet', 'Spindle', 'Rotor', 'Fuse', 'Weldon',
];

function botName(players) {
  const taken = new Set(players.map(p=>p.name.toLowerCase()));
  const available = names.filter(name=>!taken.has(name.toLowerCase()));
  if (available.length) return available[randomInt(available.length)];
  let n = 1;
  while (taken.has('bot '+n)) n++;
  return 'Bot '+n;
}

module.exports = {botName,names};
