import type { MotionCandidate } from './motion';
export const demoTrendCandidates: MotionCandidate[] = [
  {
    "id": "agent-desktop",
    "name": "agent-desktop",
    "repo": "vercel-labs/agent-desktop",
    "commit": "8e8dd7cbefe6d4421a0147aee0aad78dc6ace2b4",
    "category": "Desktop automation",
    "color": "#94c5bc",
    "license": "LICENSE",
    "credits": "Published project demos and screenshots · vercel-labs",
    "pitch": "Want your coding agent to use a desktop app? Vercel’s agent-desktop gives it a way to read controls, click them, and check what changed.",
    "assets": [
      {
        "label": "Published Codex demo",
        "path": "assets/Videos/Codex using agent-desktop.mp4"
      },
      {
        "label": "Published drag and drop demo",
        "path": "assets/Videos/Drag and Drop.mp4"
      },
      {
        "label": "Published tutorial",
        "path": "assets/Tutorial.gif"
      },
      {
        "label": "Platform architecture",
        "path": "assets/architecture-dark.png"
      }
    ],
    "beats": [
      {
        "label": "Hook",
        "headline": "Let your agent use desktop apps.",
        "narration": "Want your coding agent to use a desktop app? Vercel’s agent-desktop gives it a way to read controls, click them, and check what changed.",
        "evidence": "The read me describes accessibility snapshots, referenced controls, and the observation loop.",
        "source": "README.md",
        "assets": [
          0
        ]
      },
      {
        "label": "Demo",
        "headline": "Read. Act. Check again.",
        "narration": "These are the project’s published demos. The tool reads the operating system’s accessibility tree, so the agent can work with named controls instead of guessing where to click.",
        "evidence": "The read me describes accessibility trees and actions on element references.",
        "source": "README.md",
        "assets": [
          0
        ]
      },
      {
        "label": "Inside",
        "headline": "Your agent runs the loop.",
        "narration": "There’s no model built into this tool. Your agent decides what to do, then reads the interface again to verify the result.",
        "evidence": "The read me explicitly says the loop lives in the calling agent and no model is inside.",
        "source": "README.md",
        "assets": [
          1
        ]
      },
      {
        "label": "Use",
        "headline": "Three operating systems.",
        "narration": "It supports Mac, Windows, and Linux, with different platform requirements. On a Mac, you need to grant Accessibility permission.",
        "evidence": "Installation and platform support document operating systems and macOS permissions.",
        "source": "README.md",
        "assets": [
          3
        ]
      },
      {
        "label": "Close",
        "headline": "Start with one small task.",
        "narration": "Start with a small task in an app you know. Check the result before giving the agent a longer workflow.",
        "evidence": "Editorial suggestion based on the documented act and verify loop.",
        "source": "README.md",
        "assets": [
          2
        ]
      }
    ]
  },
  {
    "id": "rune-ui",
    "name": "Rune",
    "repo": "anomalyco/rune",
    "commit": "0ea75abef0a6caa014067a88f89518b9a04cce2b",
    "category": "Rust UI framework",
    "color": "#94c5bc",
    "license": "LICENSE",
    "credits": "Published project demos and screenshots · anomalyco",
    "pitch": "Want a native app with motion you can actually tune? Rune is a Rust interface framework with its own rendering, text, layout, and springs.",
    "assets": [
      {
        "label": "Published Rune demo",
        "path": "demo/rune.mp4"
      },
      {
        "label": "Motion study",
        "path": "demo/fx/motion-quarter-speed.mp4"
      },
      {
        "label": "Coding agent application",
        "path": "demo/opencode/session-top.png"
      },
      {
        "label": "Chat interface",
        "path": "demo/light/chat.png"
      },
      {
        "label": "Liquid metal effect",
        "path": "demo/fx/liquid-metal.png"
      }
    ],
    "beats": [
      {
        "label": "Hook",
        "headline": "Build a native interface in Rust.",
        "narration": "Want a native app with motion you can actually tune? Rune is a Rust interface framework with its own rendering, text, layout, and springs.",
        "evidence": "The read me describes the native GPU-rendered framework and its rendering, text, layout and springs.",
        "source": "README.md",
        "assets": [
          0
        ]
      },
      {
        "label": "Demo",
        "headline": "Watch the framework in motion.",
        "narration": "This is the project’s published demo. It shows finished interface examples, reusable components, and graphics effects, all from the same framework.",
        "evidence": "The read me labels the demo as real apps, rune-kit components and GPU effects.",
        "source": "README.md",
        "assets": [
          0
        ]
      },
      {
        "label": "Inside",
        "headline": "Let the agent inspect the screen.",
        "narration": "An app can also run headlessly. Your coding agent can render a picture, inspect the element tree, and drive the interface with scripted input.",
        "evidence": "The read me documents headless PNG rendering, element trees and scripted input.",
        "source": "README.md",
        "assets": [
          2
        ]
      },
      {
        "label": "Use",
        "headline": "Check one screen at a time.",
        "narration": "You could build a small settings screen, then have the agent inspect its output before adding the rest of your app.",
        "evidence": "Editorial scenario based on the documented examples and headless checking workflow.",
        "source": "README.md",
        "assets": [
          3
        ]
      },
      {
        "label": "Close",
        "headline": "Pin the version you try.",
        "narration": "Rune targets Mac, Windows, Linux, and the web. It’s pre-release software, so pin a revision when you try it.",
        "evidence": "The read me lists platforms and explicitly requires pinning a development revision.",
        "source": "README.md",
        "assets": [
          4
        ]
      }
    ]
  },
  {
    "id": "openmausbot",
    "name": "OpenMausBot",
    "repo": "milind-soni/OpenMausBot",
    "commit": "613ed01fdc2b04860ef63e3dbdcb46d7e6b1666d",
    "category": "Agent chat workspace",
    "color": "#94c5bc",
    "license": "LICENSE",
    "credits": "Published project demos and screenshots · milind-soni",
    "pitch": "Want separate chats for different AI agents? OpenMausBot puts a roster of bots in a messaging app, with a model and conversation for each one.",
    "assets": [
      {
        "label": "Published chat animation",
        "path": "docs/screenshots/chat-presence.mp4"
      },
      {
        "label": "Project interface",
        "path": "docs/screenshots/hero.png"
      },
      {
        "label": "Approval card example",
        "path": "docs/screenshots/approval-card.png"
      },
      {
        "label": "Computer panel example",
        "path": "docs/screenshots/computer-panel.png"
      },
      {
        "label": "Model picker example",
        "path": "docs/screenshots/model-picker.png"
      }
    ],
    "beats": [
      {
        "label": "Hook",
        "headline": "Give each agent its own chat.",
        "narration": "Want separate chats for different AI agents? OpenMausBot puts a roster of bots in a messaging app, with a model and conversation for each one.",
        "evidence": "The read me describes bots as contacts with individual models and conversation memory.",
        "source": "README.md",
        "assets": [
          0
        ]
      },
      {
        "label": "Demo",
        "headline": "Use the agents you already have.",
        "narration": "It can use Claude or Codex running on your machine through their existing command-line tools. You bring the account and model access.",
        "evidence": "The bring your own agents section documents local CLI processes and existing subscriptions.",
        "source": "README.md",
        "assets": [
          1
        ]
      },
      {
        "label": "Inside",
        "headline": "Keep decisions in the conversation.",
        "narration": "The published interface shows tool activity and approval cards inside the chat. You can allow or deny an action where the conversation is happening.",
        "evidence": "The features section documents inline allow and deny approval cards.",
        "source": "README.md",
        "assets": [
          2
        ]
      },
      {
        "label": "Use",
        "headline": "Choose where the work happens.",
        "narration": "A bot can use a cloud desktop or an isolated local virtual machine. Cloud services have their own accounts and possible charges.",
        "evidence": "The read me describes computer options and explicitly names paid Boat service after its trial.",
        "source": "README.md",
        "assets": [
          3
        ]
      },
      {
        "label": "Close",
        "headline": "Try one bot and one task.",
        "narration": "Start with one bot and one small task. The project is still early, and desktop capabilities differ by platform.",
        "evidence": "The status and platform sections describe early software and platform capability limits.",
        "source": "README.md",
        "assets": [
          4
        ]
      }
    ]
  },
  {
    "id": "dsh-go",
    "name": "DSH Go",
    "repo": "ccch1mneyyy/dsh-Go",
    "commit": "7f443e2df38d50a1e10fbd492b4ea7db58ea2a1b",
    "category": "Android coding agent client",
    "color": "#94c5bc",
    "license": "LICENSE",
    "credits": "Published project demos and screenshots · ccch1mneyyy",
    "pitch": "Want to keep working with your coding agent from an Android phone? DSH Go runs DeepSeek Harness on the phone or connects to a computer.",
    "assets": [
      {
        "label": "Phone and remote computer example",
        "path": "docs/assets/f-remote-en-dark.webp"
      },
      {
        "label": "Published companion animation",
        "path": "docs/assets/pet-deepy-typing-en-dark.gif"
      },
      {
        "label": "Chat steering example",
        "path": "docs/assets/f-steer-en-dark.webp"
      },
      {
        "label": "Native and web interface example",
        "path": "docs/assets/f-web-en-dark.webp"
      },
      {
        "label": "Phone control example",
        "path": "docs/assets/f-phone-en-dark.webp"
      }
    ],
    "beats": [
      {
        "label": "Hook",
        "headline": "Take your coding agent on Android.",
        "narration": "Want to keep working with your coding agent from an Android phone? DSH Go runs DeepSeek Harness on the phone or connects to a computer.",
        "evidence": "README.en.md describes an on-device runtime and remote connections to computer or server.",
        "source": "README.en.md",
        "assets": [
          0
        ]
      },
      {
        "label": "Demo",
        "headline": "A Linux environment in the app.",
        "narration": "The app includes a Linux environment without requiring root or a separate Termux installation. Your configured model provider still handles model requests.",
        "evidence": "The features section distinguishes local engine execution from external model requests.",
        "source": "README.en.md",
        "assets": [
          1
        ]
      },
      {
        "label": "Inside",
        "headline": "Steer the conversation.",
        "narration": "You can send another message while the agent is replying, queue it, or send it immediately. Finished steps collapse to keep the conversation readable.",
        "evidence": "The Chime in section documents queued messages, Send now and collapsed completed steps.",
        "source": "README.en.md",
        "assets": [
          2
        ]
      },
      {
        "label": "Use",
        "headline": "Switch views on the same chat.",
        "narration": "Switch between the native interface and the web interface on the same conversation. The published screenshots show both views.",
        "evidence": "The native and web section documents switching views on the same chat.",
        "source": "README.en.md",
        "assets": [
          3
        ]
      },
      {
        "label": "Close",
        "headline": "Keep sensitive actions with you.",
        "narration": "Phone control needs extra permissions. Sensitive actions stay with you by default, so review those controls before trying a task.",
        "evidence": "The phone control section describes permissions, sensitive actions and configurable rules.",
        "source": "README.en.md",
        "assets": [
          4
        ]
      }
    ],
    "readmePath": "README.en.md"
  }
];
