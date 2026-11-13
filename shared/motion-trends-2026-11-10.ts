import type { MotionCandidate } from './motion';

export const novemberTenMotionCandidates: MotionCandidate[] = [
  {
    "id": "cloudflare-security-audit",
    "name": "Security Audit Skill",
    "repo": "cloudflare/security-audit-skill",
    "commit": "c1c8a8c1471069fb0e188eeaff69b8e8db6564a8",
    "category": "Security workflow",
    "pitch": "Cloudflare’s security-audit skill maps a repository, tracks coverage, and sends candidate findings to an independent verifier. The report distinguishes confirmed findings from leads that still need validation. It requires a capable coding agent and an enforced sandbox for executing target code.",
    "color": "#94c5bc",
    "credits": "Pinned project documentation · cloudflare",
    "license": "LICENSE",
    "assets": [
      {
        "label": "Repository README",
        "path": "README.md",
        "sourceView": "readme"
      },
      {
        "label": "report-schema.json · Verdict",
        "path": "skills/security-audit/report-schema.json",
        "sourceView": {
          "from": 9,
          "to": 13
        }
      },
      {
        "label": "report-schema.json · Source trace",
        "path": "skills/security-audit/report-schema.json",
        "sourceView": {
          "from": 40,
          "to": 44
        }
      }
    ],
    "beats": [
      {
        "label": "Hook",
        "headline": "Check the security claim.",
        "narration": "Check the security claim. Cloudflare’s audit skill gives your coding agent a structured way to investigate a repo and record the evidence.",
        "evidence": "The read me describes source evidence and a structured six-phase audit.",
        "source": "README.md",
        "assets": [
          0
        ]
      },
      {
        "label": "Inside",
        "headline": "Map the entry points.",
        "narration": "It starts by mapping the architecture, trust boundaries and places where input enters. A coverage ledger keeps track of what got checked.",
        "evidence": "Phase one creates an architecture map and coverage ledger.",
        "source": "README.md#what-it-does",
        "assets": [
          2
        ]
      },
      {
        "label": "Gallery",
        "headline": "Try to disprove it.",
        "narration": "Each potential finding goes to a fresh verifier who tries to disprove it. The report keeps confirmed findings separate from unresolved leads.",
        "evidence": "Candidate validation and verdict definitions are documented.",
        "source": "README.md#what-it-does",
        "assets": [
          1
        ]
      },
      {
        "label": "Follow",
        "headline": "Follow for more",
        "narration": "Follow for more open source projects explained.",
        "evidence": "Publisher invitation to follow DevLoot.",
        "source": "README.md",
        "assets": [
          0
        ]
      },
      {
        "label": "Use",
        "headline": "Check the requirements.",
        "narration": "You need a coding agent that supports parallel agents and Node for the validators. Running target code also requires an enforced sandbox.",
        "evidence": "The requirements section lists the coding agent, Node and sandbox controls.",
        "source": "README.md#requirements",
        "assets": [
          0
        ]
      },
      {
        "label": "Output",
        "headline": "Read the source trail.",
        "narration": "Start with a repo you control, then inspect the source trail behind each finding before deciding what to fix.",
        "evidence": "Design principles require source-grounded boundary failures and independent validation.",
        "source": "README.md#design-principles",
        "assets": [
          1
        ]
      },
      {
        "label": "Close",
        "headline": "Explore the audit workflow.",
        "narration": "The useful output is a set of findings you can trace back to source.",
        "evidence": "The structured records and reporting phases preserve evidence.",
        "source": "README.md#what-it-does",
        "assets": [
          2
        ]
      }
    ],
    "ctaPosition": "middle"
  },
  {
    "id": "t3-code",
    "name": "T3 Code",
    "repo": "pingdotgg/t3code",
    "commit": "17a6a01d84e3adf9f29df2639d6b6079a434e1b2",
    "category": "Coding agent workspace",
    "pitch": "T3 Code lets you control supported coding agents on your computer from a phone, browser, or desktop app. Remote access still needs the host to stay running and reachable. The maintainers describe the project as early software.",
    "color": "#94c5bc",
    "credits": "Pinned project documentation · pingdotgg",
    "license": "LICENSE",
    "assets": [
      {
        "label": "Repository README",
        "path": "README.md",
        "sourceView": "readme"
      },
      {
        "label": "ProviderAdapterRegistry.ts · Connected providers",
        "path": "apps/server/src/orchestration-v2/ProviderAdapterRegistry.ts",
        "sourceView": {
          "from": 41,
          "to": 45
        }
      },
      {
        "label": "remote-access.md · Host requirement",
        "path": "docs/user/remote-access.md",
        "sourceView": {
          "from": 1,
          "to": 4
        }
      },
      {
        "label": "ProviderAdapterRegistry.ts",
        "path": "apps/server/src/orchestration-v2/ProviderAdapterRegistry.ts",
        "sourceView": {
          "from": 41,
          "to": 45
        }
      }
    ],
    "beats": [
      {
        "label": "Hook",
        "headline": "Check your agent from your phone.",
        "narration": "Check your agent from your phone. T3 Code connects a mobile, web or desktop app to the coding agents running on your computer.",
        "evidence": "The read me describes mobile, web and desktop control of local coding agents.",
        "source": "README.md",
        "assets": [
          0
        ]
      },
      {
        "label": "Inside",
        "headline": "Use your existing setup.",
        "narration": "It works with supported agents you’ve already installed and signed into. Your existing provider setup supplies the model access.",
        "evidence": "The read me describes existing subscriptions and authenticated providers.",
        "source": "README.md#installation",
        "assets": [
          1
        ]
      },
      {
        "label": "Gallery",
        "headline": "Connect another device.",
        "narration": "For remote access, T3 Connect lets your other devices reach the environment. Sign in on the host and choose that environment from your phone.",
        "evidence": "The remote access guide describes T3 Connect and environment selection.",
        "source": "docs/user/remote-access.md#t3-connect",
        "assets": [
          2
        ]
      },
      {
        "label": "Use",
        "headline": "Keep the host running.",
        "narration": "The computer doing the work has to stay running and reachable. Your phone is a way to control that environment.",
        "evidence": "The remote access guide names the running and reachable host requirement.",
        "source": "docs/user/remote-access.md",
        "assets": [
          3
        ]
      },
      {
        "label": "Output",
        "headline": "Try one small task.",
        "narration": "The maintainers call this early software and say to expect bugs. Try a small coding task and inspect its changes.",
        "evidence": "The read me explicitly describes the project as early and warns about bugs.",
        "source": "README.md#some-notes",
        "assets": [
          0
        ]
      },
      {
        "label": "Close",
        "headline": "Explore T3 Code",
        "narration": "Follow for more open source projects explained.",
        "evidence": "The pinned read me describes the project.",
        "source": "README.md",
        "assets": [
          0
        ]
      }
    ]
  },
  {
    "id": "expo-exact",
    "name": "Exact",
    "repo": "expo/exact",
    "commit": "1b13f53347c09e9dd4cb362f200724f98fd0fdf5",
    "category": "Native app framework",
    "pitch": "Exact shares an app across web, macOS, iOS, and Linux hosts. The repository includes native interface screenshots and tests an agent can run against controls, text, and application state. The Mac quick start needs Xcode, Rust, Bun, and Chrome.",
    "color": "#94c5bc",
    "credits": "Pinned project documentation · expo",
    "license": "LICENSE",
    "assets": [
      {
        "label": "Repository README",
        "path": "README.md",
        "sourceView": "readme"
      },
      {
        "label": "Project example · Web",
        "path": "docs/screenshots/softwear-web.webp"
      },
      {
        "label": "Project example · iOS",
        "path": "docs/screenshots/softwear-ios.webp"
      },
      {
        "label": "Project example · macOS",
        "path": "docs/screenshots/softwear-macos.webp"
      },
      {
        "label": "app.test.contract · UI assertions",
        "path": "apps/caltrain/app.test.contract",
        "sourceView": {
          "from": 6,
          "to": 9
        }
      },
      {
        "label": "Project example · Caltrain",
        "path": "docs/screenshots/caltrain-web.webp"
      }
    ],
    "beats": [
      {
        "label": "Hook",
        "headline": "One app, several native hosts.",
        "narration": "Build across native hosts. Exact is Expo’s experimental app framework for sharing an app across the web, Mac, iPhone and Linux.",
        "evidence": "The read me lists web, macOS, iOS and Linux hosts.",
        "source": "README.md",
        "assets": [
          1
        ]
      },
      {
        "label": "Inside",
        "headline": "See the same shop on three hosts.",
        "narration": "These project screenshots show the same shop on the web, iPhone and Mac. The interface uses each platform’s native views and controls.",
        "evidence": "The Softwear screenshot table identifies DOM, UIKit and AppKit rendering.",
        "source": "README.md",
        "assets": [
          1,
          2,
          3
        ]
      },
      {
        "label": "Gallery",
        "headline": "Give the agent a test.",
        "narration": "An agent can inspect the interface, act on controls and check the result. The example tests assert the screen, text and state.",
        "evidence": "The Caltrain tests use interface and state assertions.",
        "source": "apps/caltrain/app.test.contract",
        "assets": [
          4
        ]
      },
      {
        "label": "Follow",
        "headline": "Follow for more",
        "narration": "Follow for more open source projects explained.",
        "evidence": "Publisher invitation to follow DevLoot.",
        "source": "README.md",
        "assets": [
          0
        ]
      },
      {
        "label": "Use",
        "headline": "Start with the example.",
        "narration": "You could start with a small list app, describe what should happen, and ask the agent to run its checks across the supported hosts.",
        "evidence": "The read me provides an agent-led todo app example and multi-host tests.",
        "source": "README.md",
        "assets": [
          5
        ]
      },
      {
        "label": "Output",
        "headline": "Budget time for the toolchain.",
        "narration": "The Mac quick start needs Xcode, Rust, Bun and Chrome. The first native builds take setup time, so check the requirements first.",
        "evidence": "The quick start documents the Mac toolchain and first build cost.",
        "source": "README.md",
        "assets": [
          0
        ]
      },
      {
        "label": "Close",
        "headline": "Explore Exact.",
        "narration": "Try a small interface before committing a whole app.",
        "evidence": "The repository provides small sample applications for evaluation.",
        "source": "README.md",
        "assets": [
          4
        ]
      }
    ],
    "ctaPosition": "middle",
    "poster": "docs/screenshots/softwear-web.webp"
  },
  {
    "id": "matt-pocock-skills",
    "name": "Matt Pocock Skills",
    "repo": "mattpocock/skills",
    "commit": "4ae2317ddb22b046e26455e4f9c9b3aaaf62212d",
    "category": "Engineering workflows",
    "pitch": "Matt Pocock’s skills package small engineering workflows for specifications, testing, debugging, and review. This reel follows one path from a clear feature description to tests at agreed public boundaries and small implementation steps.",
    "color": "#94c5bc",
    "credits": "Pinned project documentation · mattpocock",
    "license": "LICENSE",
    "assets": [
      {
        "label": "Repository README",
        "path": "README.md",
        "sourceView": "readme"
      },
      {
        "label": "to-spec · Problem and solution",
        "path": "skills/engineering/to-spec/SKILL.md",
        "sourceView": {
          "from": 23,
          "to": 29
        }
      },
      {
        "label": "tdd · One slice at a time",
        "path": "skills/engineering/tdd/SKILL.md",
        "sourceView": {
          "from": 34,
          "to": 38
        }
      }
    ],
    "beats": [
      {
        "label": "Hook",
        "headline": "Make the feature clear first.",
        "narration": "Make the feature clear first. Matt Pocock’s skills give a coding agent small workflows for turning a discussion into a spec, then implementing and reviewing it.",
        "evidence": "The read me and to-spec skill describe specification and engineering workflows.",
        "source": "README.md",
        "assets": [
          0
        ]
      },
      {
        "label": "Inside",
        "headline": "Write down the decisions.",
        "narration": "Imagine adding team invitations. Before building, capture the user’s problem, the intended solution and the decisions that the code needs to follow.",
        "evidence": "The spec template includes a problem statement, solution and implementation decisions.",
        "source": "skills/engineering/to-spec/SKILL.md",
        "assets": [
          1
        ]
      },
      {
        "label": "Gallery",
        "headline": "Test the public behavior.",
        "narration": "The testing skill focuses on behavior through public interfaces. It asks you to agree on the boundaries worth testing before writing those tests.",
        "evidence": "The TDD skill defines behavior-oriented tests and agreed test seams.",
        "source": "skills/engineering/tdd/SKILL.md#seams-where-tests-go",
        "assets": [
          2
        ]
      },
      {
        "label": "Use",
        "headline": "Build one piece at a time.",
        "narration": "The implementation loop takes one test and one small piece of code at a time. Each result informs what comes next.",
        "evidence": "The TDD loop specifies one seam, one test and minimal implementation per cycle.",
        "source": "skills/engineering/tdd/SKILL.md#rules-of-the-loop",
        "assets": [
          2
        ]
      },
      {
        "label": "Output",
        "headline": "Give the agent your vocabulary.",
        "narration": "The collection also uses a project glossary to keep names consistent. Pick the workflow that fits your next task and adapt it to your repo.",
        "evidence": "The read me describes shared project vocabulary and composable skills.",
        "source": "README.md",
        "assets": [
          0
        ]
      },
      {
        "label": "Close",
        "headline": "Explore Matt Pocock Skills",
        "narration": "Follow for more open source projects explained.",
        "evidence": "The pinned read me describes the project.",
        "source": "README.md",
        "assets": [
          0
        ]
      }
    ]
  },
  {
    "id": "sure-finance",
    "name": "Sure",
    "repo": "we-promise/sure",
    "commit": "79e8a26895f7ca326b15caae1a662144d4e1822d",
    "category": "Self-hosted finance app",
    "pitch": "Sure is a community-maintained fork of Maybe Finance that you can self-host with Docker. Its documentation covers manual accounts and transactions, CSV imports, and several clients. The reel uses the project’s published example dashboard and onboarding screenshots.",
    "color": "#94c5bc",
    "credits": "Pinned project documentation · we-promise",
    "license": "LICENSE",
    "assets": [
      {
        "label": "Project example dashboard",
        "path": "docs/screenshots/dashboard-dark.webp"
      },
      {
        "label": "Repository README",
        "path": "README.md",
        "sourceView": "readme"
      },
      {
        "label": "Project guide · Expense form",
        "path": "docs/onboarding/assets/guide-expense-form.png"
      },
      {
        "label": "transaction.rb · Category and merchant",
        "path": "app/models/transaction.rb",
        "sourceView": {
          "from": 1,
          "to": 5
        }
      },
      {
        "label": "Imports API · Column mapping",
        "path": "docs/api/imports.md",
        "sourceView": {
          "from": 40,
          "to": 45
        }
      }
    ],
    "beats": [
      {
        "label": "Hook",
        "headline": "Put your accounts in one view.",
        "narration": "Put your accounts in one view. Sure is a personal finance app you can host yourself, with a dashboard for balances, spending and cash flow.",
        "evidence": "The read me describes a self-hosted app and the published dashboard screenshot.",
        "source": "README.md",
        "assets": [
          0
        ]
      },
      {
        "label": "Inside",
        "headline": "Start with one account.",
        "narration": "You could start by adding an account and recording a few expenses. The guide shows how those transactions update the history and net worth chart.",
        "evidence": "The onboarding guide describes adding accounts and transactions and chart updates.",
        "source": "docs/onboarding/guide.md",
        "assets": [
          2
        ]
      },
      {
        "label": "Gallery",
        "headline": "Keep the details organized.",
        "narration": "Transactions can have categories, merchants and tags. There’s also an import interface for bringing in data from a CSV file.",
        "evidence": "The transaction model defines categories, merchants and tags and the import API supports CSV.",
        "source": "docs/api/imports.md",
        "assets": [
          3,
          4
        ]
      },
      {
        "label": "Follow",
        "headline": "Follow for more",
        "narration": "Follow for more open source projects explained.",
        "evidence": "Publisher invitation to follow DevLoot.",
        "source": "README.md",
        "assets": [
          0
        ]
      },
      {
        "label": "Use",
        "headline": "Choose how to host it.",
        "narration": "The self-hosting guide uses Docker. Start with the sample data and check the setup before connecting any personal accounts.",
        "evidence": "The read me documents Docker hosting and optional demo data.",
        "source": "README.md#hosting-sure",
        "assets": [
          1
        ]
      },
      {
        "label": "Output",
        "headline": "A community-maintained fork.",
        "narration": "Sure continues the archived Maybe Finance codebase as a community fork. The repo links guides for the browser, desktop, mobile and other clients.",
        "evidence": "The read me documents the community fork and available clients.",
        "source": "README.md",
        "assets": [
          0
        ]
      },
      {
        "label": "Close",
        "headline": "Explore Sure.",
        "narration": "Try a small set of records and check how the views fit your needs.",
        "evidence": "The onboarding guide supports manual entry and example evaluation.",
        "source": "docs/onboarding/guide.md",
        "assets": [
          2
        ]
      }
    ],
    "ctaPosition": "middle",
    "poster": "docs/screenshots/dashboard-dark.webp"
  },
  {
    "id": "hallmark-design",
    "name": "Hallmark",
    "repo": "Nutlope/hallmark",
    "commit": "7e213cb6feb4ef82733bd66a0600b2e54ca0994c",
    "category": "Design skill",
    "pitch": "Hallmark gives coding agents material themes, task-led layouts, and browser checks at eight widths. The reel shows the repository’s Cobalt, Atelier, and Studio theme examples. You can request an audit or explicitly name an existing page to redesign.",
    "color": "#94c5bc",
    "credits": "Pinned project documentation · Nutlope",
    "license": "LICENSE",
    "assets": [
      {
        "label": "Theme example · Cobalt",
        "path": "docs/screenshots/cobalt.jpg"
      },
      {
        "label": "Theme example · Atelier",
        "path": "docs/screenshots/atelier.jpg"
      },
      {
        "label": "Theme example · Studio",
        "path": "docs/screenshots/studio.jpg"
      },
      {
        "label": "Repository README",
        "path": "README.md",
        "sourceView": "readme"
      },
      {
        "label": "SKILL.md · Visible focus and motion",
        "path": "skills/hallmark/SKILL.md",
        "sourceView": {
          "from": 25,
          "to": 27
        }
      }
    ],
    "beats": [
      {
        "label": "Hook",
        "headline": "Give the page a direction.",
        "narration": "Give the page a direction. Hallmark is a design skill that helps a coding agent choose a visual material and build around what the visitor needs to do.",
        "evidence": "The read me describes material themes and layouts based on the page’s purpose.",
        "source": "README.md",
        "assets": [
          0
        ]
      },
      {
        "label": "Inside",
        "headline": "Compare the example themes.",
        "narration": "The repo includes theme examples like this webhook page, a fragrance shop and a design studio. The themes guide color, type, texture and components.",
        "evidence": "The themes section identifies Cobalt, Atelier and Studio examples.",
        "source": "README.md#themes",
        "assets": [
          0,
          1,
          2
        ]
      },
      {
        "label": "Gallery",
        "headline": "Build around the task.",
        "narration": "For a booking page, the booking action drives the layout. A custom direction can also start from your prompt and the project’s real assets.",
        "evidence": "The read me explains task-led builds and custom direction.",
        "source": "README.md#custom",
        "assets": [
          1
        ]
      },
      {
        "label": "Use",
        "headline": "Check it in the browser.",
        "narration": "Its browser check looks at eight screen widths. The rules also call for visible keyboard focus, reduced motion support and real product facts.",
        "evidence": "The build process and Floor rules document these checks.",
        "source": "skills/hallmark/SKILL.md#the-floor",
        "assets": [
          4
        ]
      },
      {
        "label": "Output",
        "headline": "Choose audit or redesign.",
        "narration": "You can ask for an audit of an existing page or name a redesign. Check its browser requirements before relying on the rendered review.",
        "evidence": "The read me describes audit, redesign, Puppeteer and Chrome requirements.",
        "source": "README.md#redesign",
        "assets": [
          3
        ]
      },
      {
        "label": "Close",
        "headline": "Explore Hallmark",
        "narration": "Follow for more open source projects explained.",
        "evidence": "The pinned read me describes the project.",
        "source": "README.md",
        "assets": [
          0
        ]
      }
    ],
    "poster": "docs/screenshots/cobalt.jpg"
  },
  {
    "id": "addy-agent-skills",
    "name": "Addy’s Agent Skills",
    "repo": "addyosmani/agent-skills",
    "commit": "301b02b12bff98e4688e6984af6556802322bbde",
    "category": "Engineering practices",
    "pitch": "Addy Osmani’s Agent Skills packages workflows for specification, planning, incremental implementation, testing, and review. This reel follows a small search feature through verifiable slices and a bug fix through a failing regression test.",
    "color": "#94c5bc",
    "credits": "Pinned project documentation · addyosmani",
    "license": "LICENSE",
    "assets": [
      {
        "label": "Repository README",
        "path": "README.md",
        "sourceView": "readme"
      },
      {
        "label": "README · Development commands",
        "path": "README.md",
        "sourceView": {
          "from": 28,
          "to": 33
        }
      },
      {
        "label": "Incremental implementation · Verify each slice",
        "path": "skills/incremental-implementation/SKILL.md",
        "sourceView": {
          "from": 36,
          "to": 40
        }
      },
      {
        "label": "Test-driven development · The cycle",
        "path": "skills/test-driven-development/SKILL.md",
        "sourceView": {
          "from": 40,
          "to": 46
        }
      }
    ],
    "beats": [
      {
        "label": "Hook",
        "headline": "Give the agent a smaller task.",
        "narration": "Give the agent a smaller task. Addy Osmani’s Agent Skills turns engineering practices into repeatable workflows for planning, building, testing and reviewing software.",
        "evidence": "The read me describes skills spanning the software development lifecycle.",
        "source": "README.md",
        "assets": [
          0
        ]
      },
      {
        "label": "Inside",
        "headline": "Turn the idea into a plan.",
        "narration": "You could start with a small search feature. Describe the result, create the spec, then break the implementation into tasks you can verify.",
        "evidence": "The read me describes spec, plan and incremental build commands.",
        "source": "README.md#commands",
        "assets": [
          1
        ]
      },
      {
        "label": "Gallery",
        "headline": "Verify each slice.",
        "narration": "The implementation skill says to finish one small piece, test it, verify it and commit it before moving to the next slice.",
        "evidence": "The incremental implementation cycle defines implement, test, verify and commit.",
        "source": "skills/incremental-implementation/SKILL.md#the-increment-cycle",
        "assets": [
          2
        ]
      },
      {
        "label": "Follow",
        "headline": "Follow for more",
        "narration": "Follow for more open source projects explained.",
        "evidence": "Publisher invitation to follow DevLoot.",
        "source": "README.md",
        "assets": [
          0
        ]
      },
      {
        "label": "Use",
        "headline": "Reproduce the bug first.",
        "narration": "For a bug fix, the testing skill starts by reproducing the bug with a failing test, then checking the fix against that behavior.",
        "evidence": "The testing skill documents the Prove-It pattern and red-green cycle.",
        "source": "skills/test-driven-development/SKILL.md",
        "assets": [
          3
        ]
      },
      {
        "label": "Output",
        "headline": "Choose the workflow you need.",
        "narration": "The collection covers code review and browser performance too. Use the part that matches the work in front of you.",
        "evidence": "The command table includes review and web performance workflows.",
        "source": "README.md#commands",
        "assets": [
          0
        ]
      },
      {
        "label": "Close",
        "headline": "Explore Agent Skills.",
        "narration": "Start with one feature and inspect the evidence that it works.",
        "evidence": "The implementation workflow requires evidence before expanding.",
        "source": "skills/incremental-implementation/SKILL.md",
        "assets": [
          2
        ]
      }
    ],
    "ctaPosition": "middle"
  },
  {
    "id": "rea-video",
    "name": "rea-video",
    "repo": "JuneYaooo/rea-video",
    "commit": "89e27e00ec6749da7ee2b23e76e0f90c604688d1",
    "category": "Video analysis",
    "pitch": "rea-video breaks reference clips into shots and produces a report with frames, editing notes, audio analysis, and a remake plan. Its classifications need review, and the documentation explains how compression and optional vision models affect results. The reel credits the project’s published comparison demo and storyboard.",
    "color": "#94c5bc",
    "credits": "Pinned project documentation · JuneYaooo",
    "license": "LICENSE",
    "assets": [
      {
        "label": "Project comparison demo",
        "path": "docs/cases/demo.gif"
      },
      {
        "label": "Published example storyboard",
        "path": "docs/cases/v10/storyboard.jpg"
      },
      {
        "label": "Repository README",
        "path": "README.md",
        "sourceView": "readme"
      },
      {
        "label": "editing.py · Measured frame comparison",
        "path": "rea_video/aspects/editing.py",
        "sourceView": {
          "from": 20,
          "to": 24
        }
      }
    ],
    "beats": [
      {
        "label": "Hook",
        "headline": "Study how the video moves.",
        "narration": "Study how the video moves. Rea Video breaks a reference clip into shots and builds a report on the picture, sound and editing.",
        "evidence": "The read me describes shot breakdowns and reports covering picture and audio.",
        "source": "README.md",
        "assets": [
          0
        ]
      },
      {
        "label": "Inside",
        "headline": "Separate the kinds of material.",
        "narration": "It tries to identify filmed footage, generated scenes, screen recordings and graphics built in code. The report includes frames and evidence for each shot.",
        "evidence": "The read me lists supported video types and per-shot report contents.",
        "source": "README.md#what-it-can-break-down",
        "assets": [
          1
        ]
      },
      {
        "label": "Gallery",
        "headline": "Plan what you need to make.",
        "narration": "That breakdown can become a production list. Which parts need recording, which need rendering, and where do the cuts and captions land?",
        "evidence": "The read me describes remake plans and timing for captions, cuts and effects.",
        "source": "README.md",
        "assets": [
          1
        ]
      },
      {
        "label": "Use",
        "headline": "Inspect uncertain calls.",
        "narration": "You can add a video-capable model to improve the analysis. The examples show that compression and missing metadata can change the result.",
        "evidence": "The documentation describes optional models and limitations of recompressed examples.",
        "source": "README.md#examples",
        "assets": [
          2
        ]
      },
      {
        "label": "Output",
        "headline": "Use the report as a starting point.",
        "narration": "You’ll need Python and F F mpeg. Review uncertain shots and gather your own source material before building a new version.",
        "evidence": "The quick start lists prerequisites and the report identifies required source material.",
        "source": "README.md#quick-start",
        "assets": [
          3
        ]
      },
      {
        "label": "Close",
        "headline": "Explore rea-video",
        "narration": "Follow for more open source projects explained.",
        "evidence": "The pinned read me describes the project.",
        "source": "README.md",
        "assets": [
          0
        ]
      }
    ],
    "poster": "docs/cases/v10/thumb.jpg"
  }
];
