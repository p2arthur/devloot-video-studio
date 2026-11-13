// Pixelbolt renders the scene from this recipe. Run this file to write the JSON to stdout.
const width = 108;
const height = 192;
const palette = {
  k: '#0d101b', a: '#141a29', d: '#1d283b', n: '#111525', v: '#26334a',
  V: '#41516b', s: '#526982', l: '#778ba1', W: '#a7afad', w: '#fff0cf',
  r: '#52313d', R: '#a74245', c: '#ff795d', b: '#ffbc64', y: '#ffe093',
  t: '#1b4148', T: '#275c62', g: '#69d4a4', G: '#b3f4c2', p: '#665777',
  h: '#322637', m: '#694651', q: '#a47571',
};
const rect = (x, y, w, h, color) => ({ op: 'rect', x, y, w, h, color });
const ellipse = (x, y, w, h, color) => ({ op: 'ellipse', x, y, w, h, color });
const line = (x, y, x2, y2, color) => ({ op: 'line', x, y, x2, y2, color });
const stamp = (symbol, x, y, scale = 1) => ({ op: 'stamp', symbol, x, y, scale });
const type = (text, x, y, color = 'w', scale = 1, align = 'left') => ({ op: 'text', x, y, text, color, scale, align });
const dot = (x, y, color) => rect(x, y, 1, 1, color);

const symbols = {
  mark: ['.c.c.', '.c.c.', '.....', 'c.c.c', '.c.c.'],
  crow: [
    '.........nnn',
    '.......nnvVvnnn',
    '....nnnnvVVvvvnn',
    '..nnvVVvvvvvvvvnn',
    '...nnvvvvvvvvVvvnn',
    '.....nnvvVVvvvvvvnn',
    '...nnnnvVVvvvvvvnnnn',
    '....nnvvvvvvvvvnwnnnn',
    '.....nnvvvvvvnnwwnvnnn',
    '......nvvvVvvnwwbnnvnnn',
    '.....nnvvvvvvnnwwnnvnbnn',
    '.....nnvvvvvvvnnnnnnbbbbn',
    '......nnvvvvvvvvvnbbybbbbn',
    '......nnnvvvvvvvvnbbbbbbbbn',
    '....nRRRnnvvvvvvvnnnnnnnnn',
    '..nRcccccRnnvvvvnnnbbn',
    'nRRccRcccccRRnnnnnnbn',
    '.nnnnnRRccccccRRRccn',
    '......nnccRRRRRccRcn',
    '......nnnvVVvvnnRRcnnn',
    '.....nnvVVvvvvvnnRnnvnn',
    '....nnvvvvvvvVvvnnnvVvnnn',
    '....nnvvvvvvvvVvvnnnvvvvnn',
    '.....nnvvvVvvvvvvnnnnnnnnn',
    '.......nnnnnnnnnnnn',
  ].map(row => row.padEnd(27, '.')),
};

const room = [
  rect(0, 0, width, height, 'k'),
  rect(0, 52, width, 76, 'a'),
  rect(0, 56, width, 1, 'd'),
  ...Array.from({ length: 7 }, (_, row) => line(0, 62 + row * 9, 107, 62 + row * 9, 'd')),
  ...Array.from({ length: 24 }, (_, i) => {
    const x = 4 + i % 4 * 28 + Math.floor(i / 4) % 2 * 8;
    const y = 63 + Math.floor(i / 4) * 9;
    return line(x, y, x, y + 4, 'd');
  }),
  rect(86, 46, 15, 34, 'k'),
  rect(87, 47, 13, 31, 's'),
  rect(88, 48, 11, 29, 'd'),
  rect(89, 49, 9, 27, 'a'),
  line(89, 63, 97, 63, 's'),
  line(93, 49, 93, 75, 's'),
  dot(91, 53, 'w'), dot(96, 57, 'l'), dot(91, 68, 'l'),
  ellipse(94, 51, 3, 4, 'y'),

  // Wooden shelf, CRT shell, screen rim and ventilation.
  ellipse(10, 119, 88, 17, 'n'),
  rect(0, 132, width, 12, 'h'), rect(0, 131, width, 2, 'q'),
  rect(0, 136, width, 1, 'm'), rect(0, 144, width, 2, 'n'),
  line(6, 140, 28, 140, 'm'), line(68, 140, 91, 140, 'm'),
  rect(43, 111, 23, 13, 'd'), rect(37, 124, 34, 4, 's'),
  rect(37, 127, 34, 2, 'n'),
  rect(19, 57, 70, 58, 'n'), rect(23, 55, 64, 62, 'n'),
  rect(21, 59, 65, 54, 's'), rect(23, 57, 60, 2, 'W'),
  rect(23, 59, 59, 50, 'l'), rect(25, 61, 55, 46, 'v'),
  rect(27, 63, 51, 42, 'n'), rect(29, 65, 47, 38, 'a'),
  rect(24, 110, 58, 3, 'V'), rect(83, 62, 3, 46, 'V'),
  ...Array.from({ length: 6 }, (_, i) => line(84, 71 + i * 4, 85, 71 + i * 4, 'n')),
  rect(28, 108, 9, 2, 'd'), rect(39, 108, 8, 2, 'd'),
  rect(65, 108, 5, 2, 'd'),

  // Keyboard and mug.
  rect(45, 123, 32, 6, 's'), rect(43, 127, 35, 3, 'd'),
  ...Array.from({ length: 12 }, (_, i) => rect(46 + i % 6 * 5, 124 + Math.floor(i / 6) * 2, 3, 1, 'l')),
  rect(85, 114, 10, 13, 'r'), rect(86, 114, 8, 12, 'R'), rect(86, 114, 8, 2, 'c'),
  rect(94, 117, 4, 5, 'c'), rect(94, 118, 2, 3, 'a'),
  rect(88, 118, 4, 5, 'y'),
  line(9, 154, 98, 154, 'd'), line(9, 175, 98, 175, 'd'),
  type('DEVLOOT LAB', 54, 180, 'l', 1, 'center'),
];

const phase = { typing: 20, passed: 51, closing: 78 };
const frames = Array.from({ length: 96 }, (_, i) => {
  const typing = i >= phase.typing && i < phase.passed;
  const passed = i >= phase.passed;
  const closing = i >= phase.closing;
  const statusColor = passed ? 'g' : typing ? 'b' : 'c';
  const screen = passed ? 't' : typing ? 'd' : 'r';
  const elapsed = i - phase.passed;
  const ops = [
    stamp('mark', 11, 14, 2),
    type('DEVLOOT', 24, 15, 'w'),
    type('01', 97, 15, 'l', 1, 'right'),
    line(10, 26, 97, 26, 'V'),
    type('MIDNIGHT', 54, 31, 'w', 2, 'center'),
    type('BUILD', 54, 47, 'c', 1, 'center'),

    rect(29, 65, 47, 38, screen),
    ...Array.from({ length: 9 }, (_, row) => line(29, 66 + row * 4, 75, 66 + row * 4, passed ? 'T' : typing ? 'V' : 'R')),
    rect(29, 66 + i % 33, 47, 1, passed ? 'T' : 'V'),
    dot(72, 109, statusColor),
    stamp('crow', 11, 103 + (typing && i % 6 === 1 ? 1 : 0), 1),
  ];

  if (i % 31 === 8) ops.push(line(27, 110, 30, 110, 'v'), line(26, 111, 29, 111, 'v'));
  if (typing) {
    const fill = Math.min(39, 2 + Math.floor((i - phase.typing) * 1.36));
    const hand = i % 6 < 2 ? 125 : 120;
    ops.push(type('RUNNING', 53, 77, 'y', 1, 'center'), rect(32, 91, 41, 5, 'n'), rect(33, 92, fill, 3, 'b'));
    ops.push(line(32, 121, 44, hand, 'n'), line(33, 122, 44, hand + 1, 'v'), ellipse(42, hand, 7, 3, 'V'));
    if (i % 3 === 0) ops.push(dot(54 + i % 11, 124, 'y'), dot(57 + i % 11, 120, 'c'));
  } else if (passed) {
    ops.push(type('BUILD', 53, 73, 'w', 1, 'center'), type('PASSED', 53, 84, 'G', 1, 'center'));
    ops.push(line(47, 96, 51, 100, 'g'), line(51, 100, 59, 93, 'g'));
    if (elapsed < 17) {
      for (let spark = 0; spark < 14; spark++) {
        const angle = spark / 14 * Math.PI * 2;
        const x = 53 + Math.round(Math.cos(angle) * (23 + elapsed * 1.5));
        const y = 83 + Math.round(Math.sin(angle) * (19 + elapsed * 1.4));
        ops.push(rect(x, y, elapsed < 7 ? 2 : 1, 1, spark % 3 === 0 ? 'y' : 'g'));
      }
    }
  } else {
    ops.push(type('BUILD', 53, 76, 'w', 1, 'center'), type('FAILED', 53, 87, 'y', 1, 'center'));
  }
  if (i % 17 < 12) {
    const rise = i % 17;
    ops.push(dot(89 + (rise % 5 > 2 ? 1 : 0), 111 - Math.floor(rise / 2), rise < 5 ? 'W' : 's'));
  }

  if (closing) {
    ops.push(rect(8, 152, 92, 25, 'n'), rect(10, 152, 88, 22, 'c'));
    ops.push(type('FOLLOW FOR MORE', 54, 155, 'k', 1, 'center'), type('OPEN SOURCE', 54, 165, 'k', 1, 'center'));
  } else {
    ops.push(type(typing ? 'PATCHING...' : passed ? 'GREEN AT LAST' : 'ONE BUG LEFT', 54, 160, statusColor, 1, 'center'));
  }
  return { name: `shot-${i.toString().padStart(2, '0')}`, from: 'room', duration: 125, ops };
});

const recipe = {
  version: 1,
  name: 'midnight-build',
  width, height, palette, symbols,
  frames: [{ name: 'room', duration: 125, ops: room }, ...frames],
  animations: { film: { frames: frames.map(frame => frame.name), loop: false } },
};
process.stdout.write(JSON.stringify(recipe, null, 2) + '\n');
