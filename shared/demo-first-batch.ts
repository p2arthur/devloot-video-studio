/** Approved subject list; original copy for the 45-second Instagram experiment. */
export const demoFirstBatch = [
  {
    id: 'line-art-animation', name: 'Line Art Animation', repo: 'JDhruv14/line-art-animation',
    commit: 'c43d698913cf0ad44f984c7ae14c5348010594d3', slot: '2026-11-12T09:00:00-08:00',
    narration: [
      'Turn a sketch into a living street. Line Art Animation is a Claude skill and TypeScript library for scenes like this.',
      'Everything here is drawn live in SVG. You can zoom in on the characters and keep the lines sharp.',
      'Watch the feet. A motion solver keeps each planted foot in place while the body moves over it.',
      'Then one walker becomes a whole street, with passing cyclists, a boat on the canal, and birds above the shops.',
      'The scene responds to you, too. Drag the sun to move from daylight to glowing windows, lanterns, and reflections at night.',
      'Start with the walker example, then make a scene of your own. Follow for more open-source projects worth trying.',
    ],
    caption: "the windows lighting up at night is the part that sells it.\n\nLine Art Animation draws moving SVG scenes, from one walker to a whole street. start with the walker example, then make the scene your own.\n\nrepo: https://github.com/JDhruv14/line-art-animation\nfootage: the project's village and walker examples, recorded from the pinned source.\n\nAI narration.",
  },
  {
    id: 'robokit', name: 'RoboKit', repo: 'openrobokit/robokit',
    commit: '736f112df93eb40930219501246032605202684a', slot: '2026-11-12T13:00:00-08:00',
    narration: [
      'Make a robot hand spin a pen. RoboKit is a Python toolkit for robotics, and this is one of its published simulations.',
      'You define a task, such as where a hand should move, and an optimizer searches for a solution.',
      'This hand turns a cube. This humanoid climbs a box. Each example gives the solver a different movement problem.',
      'The toolkit covers motion planning, grasping, and transferring human motion onto robot models. It can solve many problems in parallel.',
      'These are simulations. A good result here still needs validation before you try it on a physical robot.',
      'Start with the example closest to your robot and task. Follow for more open-source projects worth trying.',
    ],
    caption: "robot pen spinning is a very specific rabbit hole.\n\nRoboKit's published simulations include a hand spinning a pen, turning a cube, and a humanoid climbing a box. it's a Python toolkit for setting up and solving robotics tasks.\n\nrepo: https://github.com/openrobokit/robokit\nfootage: RoboKit's published simulations, linked from the project README.\n\nAI narration.",
  },
  {
    id: 'musike', name: 'Musike', repo: 'Ernani1234/musike',
    commit: '41706772a4c1e774e3bf1731ca28711fa1529cf4', slot: '2026-11-12T17:00:00-08:00',
    narration: [
      'Play YouTube music in your own player. Musike wraps the catalog in an app with playlists, favorites, and a listening queue.',
      'These are the project’s published screens. The desktop player lets you switch between audio and video at the same point in a track.',
      'You can browse albums, find artists, or search for several songs together by pasting a list.',
      'Your library can be exported and imported on another instance. That gives you a way to move playlists between your own setups.',
      'It runs on desktop, in a browser, or as a self-hosted server. The standalone Android and iPhone apps are audio only.',
      'Start with the download for your device and check its setup notes. Follow for more open-source projects worth trying.',
    ],
    caption: "your music player can be a GitHub repo.\n\nMusike is a personal player for YouTube's catalog, with playlists, favorites, and desktop audio or video playback. the mobile apps are audio-only.\n\nrepo: https://github.com/Ernani1234/musike\nvisuals: the project's published screenshots and README, presented with camera movement.\n\nAI narration.",
  },
  {
    id: 'jolt-physics', name: 'Jolt Physics', repo: 'jrouwe/JoltPhysics',
    commit: 'dc2afef0554e90d6e7e8c318634dba650c6c2c7e', slot: '2026-11-12T21:00:00-08:00',
    narration: [
      'Give your game a pile of ragdolls. Jolt Physics is the physics and collision library behind this demo.',
      'It handles how bodies collide, fall, and push against each other. The joints let a character bend without falling into separate pieces.',
      'The same project includes vehicles, with wheels, suspension, and a simulated engine. You can start from a working sample.',
      'When objects settle, the engine can put them to sleep. This colored demo shows which bodies are still being simulated.',
      'The library is designed for games and virtual reality. It makes approximations, so those uses are the intended fit.',
      'Browse the samples, pick one behavior your game needs, and build from there. Follow for more open-source projects worth trying.',
    ],
    caption: "the ragdoll pile deserves a closer look.\n\nJolt Physics is a physics and collision library for games and VR. this video shows its ragdoll, vehicle, and sleeping-body samples.\n\nrepo: https://github.com/jrouwe/JoltPhysics\nfootage: Jorrit Rouwe / Jolt Physics, “160 Ragdolls in a Pile”, “Vehicle Demo” and “160 Ragdolls in a Pile (Sleeping Visualization)”. Author uploads identify a Creative Commons Attribution license. Clips cropped, shortened, and narrated.\nhttps://www.youtube.com/watch?v=pwyCW0yNKMA\nhttps://www.youtube.com/watch?v=A_gvLH4KKDA\nhttps://www.youtube.com/watch?v=7ZMm7yObpqs\n\nAI narration.",
  },
] as const;
