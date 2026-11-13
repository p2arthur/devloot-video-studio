import type { MotionCandidate } from './motion';
export const morningDemoCandidates: MotionCandidate[] = [
  {
    "id": "pixelfx",
    "name": "PixelFX",
    "repo": "patch-gg/pixelfx",
    "commit": "044e12a45dc9cc312cec50ee606dfc98afe5adc2",
    "category": "Pixel art game effects",
    "color": "#94c5bc",
    "license": "LICENSE",
    "credits": "Published project demo · patch-gg/pixelfx",
    "readmePath": "README.md",
    "pitch": "Want a sword hit to feel heavier? Pixel Effects pairs pixel art attacks with a character’s wind-up, a pause on contact, and a target that reacts.",
    "assets": [
      {
        "label": "Published combat demo · sword",
        "path": "docs/readme/acts.gif",
        "crop": {
          "x": 0,
          "y": 0,
          "width": 394,
          "height": 213
        }
      },
      {
        "label": "Published combat demo · hammer",
        "path": "docs/readme/acts.gif",
        "crop": {
          "x": 394,
          "y": 0,
          "width": 394,
          "height": 213
        }
      },
      {
        "label": "Published combat demo · frost nova",
        "path": "docs/readme/acts.gif",
        "crop": {
          "x": 0,
          "y": 426,
          "width": 394,
          "height": 214
        }
      },
      {
        "label": "Published effects montage",
        "path": "docs/readme/montage.gif"
      }
    ],
    "beats": [
      {
        "label": "Hook",
        "headline": "Make the hit feel heavy.",
        "narration": "Want a sword hit to feel heavier? Pixel Effects pairs pixel art attacks with a character’s wind-up, a pause on contact, and a target that reacts.",
        "evidence": "The acting section describes wind-up, hit freeze, target reaction and recovery.",
        "source": "README.md",
        "assets": [
          0
        ],
        "clipStart": 0
      },
      {
        "label": "Demo",
        "headline": "Watch the body sell the hit.",
        "narration": "Watch the published demo. The character commits to the swing, the picture freezes at impact, and the target rocks back before the recovery.",
        "evidence": "The published acts GIF and acting section show the attack sequence.",
        "source": "README.md",
        "assets": [
          1
        ],
        "clipStart": 1
      },
      {
        "label": "Gallery",
        "headline": "Fire. Frost. Portals.",
        "narration": "The library also has fire, frost, portals, weather, and pickups. Each effect is a small piece of code you can recolor or mirror.",
        "evidence": "The introduction and catalog list effects and palette/mirroring support.",
        "source": "README.md",
        "assets": [
          2,
          3
        ],
        "clipStart": 0
      },
      {
        "label": "Use",
        "headline": "Use code or sprite sheets.",
        "narration": "Use the code in a browser game, or export sprite sheets for another engine. The timing data helps you line effects up with your own character.",
        "evidence": "The use one and acting sections document sprite exports and timing metadata.",
        "source": "README.md",
        "assets": [
          0,
          2
        ],
        "clipStart": 3
      },
      {
        "label": "Close",
        "headline": "Start with one attack.",
        "narration": "Start with one attack and compare the motion around the hit. The code and effects are MIT licensed.",
        "evidence": "The acting section and license section support the workflow and license.",
        "source": "README.md",
        "assets": [
          1
        ],
        "clipStart": 5
      }
    ]
  },
  {
    "id": "cinecode",
    "name": "Cinecode",
    "repo": "sarpstar/cinecode",
    "commit": "67f9807112b97ae253d4a5f0eccaccc46c3b2633",
    "category": "Films made with code",
    "color": "#94c5bc",
    "license": "LICENSE",
    "credits": "Published project demo · sarpstar/cinecode",
    "readmePath": "README.en.md",
    "pitch": "Want to make a short film with your coding agent? Cinecode turns a brief into scripted scenes, rendered frames, and a finished video.",
    "assets": [
      {
        "label": "Published Cinecode showreel",
        "path": "docs/media/reel.gif"
      },
      {
        "label": "Published watch film still",
        "path": "docs/media/stills/ilktik.jpg"
      },
      {
        "label": "Published train film still",
        "path": "docs/media/stills/tren.jpg"
      }
    ],
    "beats": [
      {
        "label": "Hook",
        "headline": "This film is made of code.",
        "narration": "Want to make a short film with your coding agent? Cinecode turns a brief into scripted scenes, rendered frames, and a finished video.",
        "evidence": "The introduction describes the coding-agent film workflow and MP4 output.",
        "source": "README.en.md",
        "assets": [
          0
        ],
        "clipStart": 6
      },
      {
        "label": "Demo",
        "headline": "From gears to whole worlds.",
        "narration": "These are the project’s published examples. Watch gears, a miniature city, and an underwater whale are all part of its reel of scenes rendered from code.",
        "evidence": "The reel alt text and caption identify watch mechanics, miniature city and whale, and code rendering.",
        "source": "README.en.md",
        "assets": [
          0
        ],
        "clipStart": 10
      },
      {
        "label": "Inside",
        "headline": "Choose the look before the build.",
        "narration": "You pick the medium and the look, then review a plan and the first two scenes before the rest of the film is built.",
        "evidence": "What you can make and How it works document medium, direction board, plan and first scenes.",
        "source": "README.en.md",
        "assets": [
          0
        ],
        "clipStart": 18
      },
      {
        "label": "Use",
        "headline": "Start with a short scene.",
        "narration": "You could begin with a fifteen-second product scene. Review a draft, adjust what feels wrong, and render the finished version.",
        "evidence": "The README documents 15-second clips, product films and draft revision.",
        "source": "README.en.md",
        "assets": [
          0
        ],
        "clipStart": 23
      },
      {
        "label": "Close",
        "headline": "Check your rendering setup.",
        "narration": "It runs with a coding agent on your computer and needs Chrome, video tools, and a usable graphics processor.",
        "evidence": "Requirements specify coding agent, Chrome, ffmpeg and GPU.",
        "source": "README.en.md",
        "assets": [
          0
        ],
        "clipStart": 0
      }
    ]
  }
];
