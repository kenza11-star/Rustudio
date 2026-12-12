import { createHash } from "node:crypto";
type Obj=Record<string,unknown>;
export const SKILL_TOOL="gateway_skills";
export const SKILL_VERSION="1.1.0";
const catalog=[
  {
    "id": "modeling-3d",
    "title": "3D Modeling",
    "tags": "model mesh modeling modelling blender topology uv sculpt bentuk 3d karakter prop",
    "summary": "Block out proportions and silhouette before details; inspect front, side and perspective.",
    "guide": "Use coherent topology, bevels at visible edges, consistent scale and pivots. Check normals, UV seams, material slots and triangle cost. Prefer reusable modular assets. If native mesh creation is unavailable, use supported primitives or import licensed meshes; do not pretend Blender is connected. Verify imported geometry, collisions and visual fidelity.",
    "refs": [
      "https://create.roblox.com/docs/parts/meshes",
      "https://docs.blender.org/manual/en/latest/addons/scene_gltf2.html"
    ]
  },
  {
    "id": "roblox-studio",
    "title": "Roblox Studio",
    "tags": "roblox rustudio studio map explorer instance place game",
    "summary": "Inspect the actual place, hierarchy and native tool schemas before editing.",
    "guide": "Plan a small vertical slice; use named models, consistent pivots and folders; preserve unrelated content. Apply changes through native tools, inspect resulting hierarchy, playtest and save through supported native operations. Do not invent asset IDs or claim a publish or save without confirmation.",
    "refs": [
      "https://create.roblox.com/docs/projects/data-model"
    ]
  },
  {
    "id": "luau",
    "title": "Luau Engineering",
    "tags": "luau lua script scripting code coding module programming",
    "summary": "Read existing scripts and identify the smallest coherent change.",
    "guide": "Separate client, server and shared modules according to ownership. Use clear types, event-driven logic, connection cleanup and explicit error handling. Validate inputs, handle respawns and shutdown, inspect output, and test positive and negative cases before saving.",
    "refs": [
      "https://create.roblox.com/docs/scripting/events",
      "https://create.roblox.com/docs/projects/data-model"
    ]
  },
  {
    "id": "environment",
    "title": "Environment Art & Level Design",
    "tags": "map world environment terrain landscape forest river building architecture biome level hutan pohon",
    "summary": "Establish traversal, landmarks and composition in a blockout.",
    "guide": "Define scale, sightlines, paths and gameplay zones. Build modular structures; vary vegetation silhouettes and density using seeded placement. Keep navigable spaces readable, use intentional lighting and materials, avoid decorative clutter, and test routes at player eye level.",
    "refs": []
  },
  {
    "id": "materials",
    "title": "PBR Materials & Lighting",
    "tags": "pbr texture material shader lighting hdr color tekstur pencahayaan",
    "summary": "Choose a coherent palette and physical material references.",
    "guide": "Use correct base color, roughness, metallic and normal textures where supported. Check UVs, texel density and lighting from several angles. Reuse materials and avoid excessive transparency or light counts; verify appearance on target graphics settings.",
    "refs": [
      "https://docs.blender.org/manual/en/latest/addons/scene_gltf2.html"
    ]
  },
  {
    "id": "rigging",
    "title": "Character Rigging",
    "tags": "rig rigging humanoid bones skeleton skinning weights character manekin",
    "summary": "Verify skeleton hierarchy, joint orientation and neutral pose.",
    "guide": "Use clean deformation loops, normalized skin weights and sensible joint limits. Test bends, contacts and mesh intersections. Preserve root transforms and animation compatibility; validate actual importer support before export.",
    "refs": []
  },
  {
    "id": "animation",
    "title": "Animation & Motion",
    "tags": "animation animate animasi idle run walk jump dance tween motion locomotion",
    "summary": "Design key poses and timing around readable motion.",
    "guide": "Use anticipation, follow-through and easing; ensure feet contact surfaces and transitions blend. Separate locomotion from secondary motion, reuse compatible clips, clean up tracks and verify transitions during live play.",
    "refs": []
  },
  {
    "id": "vfx",
    "title": "VFX & Cinematics",
    "tags": "vfx effect efek particle aura cinematic scene impact visualisasi",
    "summary": "Define a visual beat, palette and duration before effects.",
    "guide": "Layer readable shapes, restrained particles and timed lighting; use local presentation where appropriate. Pool reusable emitters, clean up temporary objects and provide reduced-motion options. Test camera framing and device performance.",
    "refs": [
      "https://create.roblox.com/docs/performance-optimization/improve"
    ]
  },
  {
    "id": "ui-ux",
    "title": "Game UI/UX",
    "tags": "ui ux gui interface hud menu shop inventory mobile responsive tampilan design",
    "summary": "Define interaction hierarchy and match supplied references.",
    "guide": "Use consistent spacing, typography, accessible contrast and comfortable touch targets. Make every control functional; design loading, empty, disabled and error states. Test portrait and landscape, input focus and controller navigation where supported.",
    "refs": []
  },
  {
    "id": "game-design",
    "title": "Gameplay & Progression",
    "tags": "gameplay game design progression quest loop reward balance leveling economy ekonomi",
    "summary": "Define a testable core loop with meaningful player choices.",
    "guide": "Prototype onboarding, progression and challenge curves; make rewards predictable and transparent. Measure pacing with representative playtests. Keep optional purchases clearly explained and avoid manipulative pressure or paid randomized rewards.",
    "refs": []
  },
  {
    "id": "physics",
    "title": "Game Physics & Math",
    "tags": "physics fisika math matematika collision gravity velocity movement constraint",
    "summary": "Specify units, coordinate spaces and ownership before implementation.",
    "guide": "Use engine physics for motion, collisions and constraints. Keep decorative objects non-collidable where appropriate; test slopes, contact, timestep variation and extreme inputs. Prefer measurable behavior to visually plausible but inconsistent motion.",
    "refs": []
  },
  {
    "id": "npc-ai",
    "title": "NPC Behavior",
    "tags": "npc ai enemy monster animal pathfinding navigation behavior hewan",
    "summary": "Define state transitions, perception and navigation limits.",
    "guide": "Use bounded state machines, navigation checks and recovery when paths fail. Stagger expensive decisions, avoid per-frame global scans, clean up NPCs and test pursuit, idle and return states in varied terrain.",
    "refs": []
  },
  {
    "id": "networking",
    "title": "Multiplayer Networking",
    "tags": "network multiplayer remote event replication server client latency online",
    "summary": "Keep authoritative game state on the server.",
    "guide": "Validate client requests, permissions and ownership; rate-limit abusive requests, bound payloads and avoid unnecessary replication. Clients handle responsive presentation. Test multiple players, disconnects and race conditions.",
    "refs": [
      "https://create.roblox.com/docs/scripting/security/client-server-boundary"
    ]
  },
  {
    "id": "persistence",
    "title": "Data Persistence",
    "tags": "datastore persistence save data inventory storage backup",
    "summary": "Identify which data must survive reconnects and schema versions.",
    "guide": "Validate data shape, use supported atomic updates, bounded retry and explicit failure handling. Avoid treating a failed read as new data. Test reconnect, concurrent updates and migration. Confirm backups separately from progress notes.",
    "refs": []
  },
  {
    "id": "performance",
    "title": "Mobile Performance",
    "tags": "performance optimization optimize optimasi fps lag ram memory profiling low end",
    "summary": "Measure a baseline before optimizing.",
    "guide": "Reduce redundant instances, update loops, excess remote traffic and unnecessary collisions. Reuse assets, bound temporary effects, profile representative scenes and compare CPU, memory and frame time before and after changes. Keep visual quality unless a measured tradeoff is necessary.",
    "refs": [
      "https://create.roblox.com/docs/performance-optimization/design",
      "https://create.roblox.com/docs/performance-optimization/improve"
    ]
  },
  {
    "id": "debugging",
    "title": "Systematic Debugging",
    "tags": "debug bug error crash fix troubleshoot rusak gagal",
    "summary": "Reproduce the failure and inspect evidence before editing.",
    "guide": "Check output, runtime state and recent changes; isolate one cause, make the smallest fix, then run a regression check. Never claim a test passed unless executed. If the tool disconnects after editing, inspect actual state before retrying.",
    "refs": []
  },
  {
    "id": "testing",
    "title": "Testing & QA",
    "tags": "test testing qa verification regression playtest validasi",
    "summary": "Define observable acceptance criteria and edge cases.",
    "guide": "Check normal, empty, invalid and reconnect scenarios. Exercise actual controls and multiplayer behavior when available; separate simulated from live results. Record evidence, unresolved issues and save status.",
    "refs": []
  },
  {
    "id": "recovery",
    "title": "Crash Recovery & Continuity",
    "tags": "crash recovery autosave checkpoint reconnect continue resume lanjut backup",
    "summary": "Inspect current place and last verified checkpoint before resuming.",
    "guide": "Record concise project ID, completed work, pending steps and verification evidence using available note tools. Save actual map or scripts through supported native operations. Never mistake a memory note for a map backup or automatically replay ambiguous edits.",
    "refs": []
  },
  {
    "id": "architecture",
    "title": "Software Architecture",
    "tags": "architecture refactor module clean code design pattern dependency maintainability",
    "summary": "Understand ownership and existing boundaries before restructuring.",
    "guide": "Prefer small reusable modules and explicit interfaces, preserve backward compatibility, reduce coupling and avoid unnecessary dependencies. Make incremental changes with tests and document migration risks.",
    "refs": []
  },
  {
    "id": "security",
    "title": "Game Security",
    "tags": "security validation exploit prevention anti cheat permission secure",
    "summary": "Treat clients and external inputs as untrusted.",
    "guide": "Validate action permissions, state and bounds on the server. Use rate limits, least privilege and safe error messages. Keep credentials out of scripts and logs; test unauthorized operations without weakening protections.",
    "refs": [
      "https://create.roblox.com/docs/scripting/security/client-server-boundary"
    ]
  },
  {
    "id": "assets",
    "title": "Asset Pipeline & Import",
    "tags": "asset import export glb gltf fbx obj mesh texture license",
    "summary": "Verify format and importer capabilities before transferring assets.",
    "guide": "Check legal usage rights, scale, axes, normals, UVs, material compatibility and naming. Preserve original files, use reusable assets, verify imports in actual scene and avoid claiming unsupported format conversions.",
    "refs": [
      "https://create.roblox.com/docs/parts/meshes",
      "https://docs.blender.org/manual/en/latest/addons/scene_gltf2.html"
    ]
  },
  {
    "id": "audio",
    "title": "Game Audio",
    "tags": "audio sound music sfx ambience suara",
    "summary": "Plan sound cues, ambience and volume priorities.",
    "guide": "Use licensed or original assets, spatialize where useful, avoid looping duplicates, set sensible volume and cleanup, and offer volume controls. Verify audio IDs and playback in the actual environment.",
    "refs": []
  },
  {
    "id": "camera",
    "title": "Camera & Controls",
    "tags": "camera pov controls joystick analog input controller mobile",
    "summary": "Define camera behavior and supported input modes.",
    "guide": "Use smooth bounded transitions, collision-aware camera movement and consistent input mapping. Test touch cancellation, respawn, UI focus and different aspect ratios. Avoid camera motion that impairs readability.",
    "refs": []
  },
  {
    "id": "token-efficiency",
    "title": "Context & Token Efficiency",
    "tags": "token context efficiency hemat batch discovery optimize ai",
    "summary": "Inspect only the relevant scene branch and script sections.",
    "guide": "Use gateway discovery, read batches and known hashes for repeated inspection. Retrieve only relevant skill summaries; request full instructions when needed. Preserve exact source and full native tool access. Record short checkpoints rather than repeating conversation history.",
    "refs": []
  },
  {
    "id": "procedural-modeling",
    "title": "Procedural Modeling",
    "tags": "procedural modeling model prosedural geometry generator parametric mesh",
    "summary": "Define parameters, bounds and a deterministic seed.",
    "guide": "Build reusable generators with explicit dimensions and pivots. Validate topology, normals and material assignment; cap segment counts and instance budgets. Preview several seeds and edge parameter values, then bake only when the target supports it.",
    "refs": []
  },
  {
    "id": "procedural-world",
    "title": "Procedural World Generation",
    "tags": "world generation terrain biome chunk seed procedural dunia peta",
    "summary": "Define chunk scale, biome rules and traversal constraints.",
    "guide": "Generate terrain and landmarks deterministically; keep spawn and route connectivity valid across chunk borders. Bound streaming work, reuse assets, test seeds and unload unused chunks. Preserve player builds and persistent state across regeneration.",
    "refs": []
  },
  {
    "id": "architectural-modeling",
    "title": "Architectural Modeling",
    "tags": "architecture building house modular interior facade bangunan rumah",
    "summary": "Block out a consistent grid, floor heights and usable spaces.",
    "guide": "Use modular wall, floor and roof kits with aligned pivots. Detail entrances and silhouettes without obstructing movement; separate collision from ornament. Verify stairs, door clearance, lighting and scale from player eye level.",
    "refs": []
  },
  {
    "id": "character-anatomy",
    "title": "Character Anatomy",
    "tags": "anatomy character proportions silhouette animal creature anatomy anatomi hewan karakter",
    "summary": "Establish species-appropriate proportions and a clear silhouette.",
    "guide": "Use reference turnarounds and simplified volumes to plan limbs and joints; match the intended stylization rather than adding detail indiscriminately. Check front, side and rear views, balance and deformation space before rigging.",
    "refs": []
  },
  {
    "id": "inverse-kinematics",
    "title": "Inverse Kinematics (IK)",
    "tags": "ik inverse kinematics foot placement bone joint contact",
    "summary": "Identify the actual rig, supported constraints and target contacts.",
    "guide": "Define chain roots, end effectors and bend direction; constrain joint limits and blend IK with existing animation. Test reachable and unreachable targets, foot contact, slopes and transitions. Fall back cleanly when IK is unsupported.",
    "refs": []
  },
  {
    "id": "procedural-animation",
    "title": "Procedural Animation",
    "tags": "procedural animation animasi prosedural spring locomotion pose",
    "summary": "Choose the motion inputs, timing and ownership.",
    "guide": "Drive bounded pose offsets from speed, phase and contact using frame-rate independent math. Blend with existing clips, avoid conflicting joint writers, clean up updates when inactive and test idle, acceleration and respawn.",
    "refs": []
  },
  {
    "id": "shader-engineering",
    "title": "Shader Engineering",
    "tags": "shader rendering shading pbr material shader grafis",
    "summary": "Inspect renderer capabilities before selecting an effect.",
    "guide": "Use only supported material, texture and lighting features. Separate color and normal data, minimize expensive overdraw and test low graphics settings. If custom shaders are unavailable, approximate with supported materials and explicitly document the limitation.",
    "refs": []
  },
  {
    "id": "cinematic-direction",
    "title": "Cinematic Direction",
    "tags": "cinematic camera cutscene storyboard framing shot sinematik adegan",
    "summary": "Storyboard readable shots and define their start and end states.",
    "guide": "Sequence camera, character motion, audio and effects around clear beats; keep controls recoverable on skip, respawn or interruption. Use restrained camera shake, check accessibility and test actual transitions in play mode.",
    "refs": []
  },
  {
    "id": "reference-analysis",
    "title": "Reference Analysis",
    "tags": "reference screenshot visual comparison referensi gambar blueprint",
    "summary": "Translate references into concrete visual and functional criteria.",
    "guide": "Extract proportions, hierarchy, palette, spacing and behavior; identify features not shown rather than guessing. Build a small comparison view, preserve requested style and verify with actual screenshots. Respect asset licensing and avoid claiming exact fidelity without evidence.",
    "refs": []
  },
  {
    "id": "economy-balancing",
    "title": "Economy Balancing",
    "tags": "economy balance progression reward income price pacing ekonomi harga",
    "summary": "Model earnings, costs and progression time before setting values.",
    "guide": "Simulate representative play sessions with transparent assumptions; control inflation using understandable sinks and earnable upgrades. Avoid paid chance mechanics or pressure tactics. Verify early, mid and late pacing and adjust from observed results.",
    "refs": []
  },
  {
    "id": "trading-system",
    "title": "Trading System",
    "tags": "trade trading exchange item swap tukar barang perdagangan",
    "summary": "Define ownership, eligibility and a clear mutual-confirmation flow.",
    "guide": "Keep exchanges server-authoritative; validate both inventories and item versions, invalidate acceptance on any change, commit atomically or cancel without loss. Bound requests, prevent duplicate transfer and test disconnects and concurrent offers.",
    "refs": []
  },
  {
    "id": "inventory-architecture",
    "title": "Inventory Architecture",
    "tags": "inventory item slot stack equipment hotbar inventaris barang",
    "summary": "Define stable item IDs, ownership, capacity and stacking rules.",
    "guide": "Separate item definitions from owned instances; validate grants, moves and equipment on the server. Handle capacity and persistence failures explicitly, keep UI synchronized and test duplicates, reconnect and full inventory.",
    "refs": []
  },
  {
    "id": "ai-state-machine",
    "title": "AI State Machine",
    "tags": "npc ai state machine behavior transition chase patrol hewan monster",
    "summary": "Specify states, transition guards and recovery rules.",
    "guide": "Use explicit idle, movement and return states with bounded update frequency. Handle invalid targets, unreachable paths and cleanup; avoid duplicate loops and transition thrashing. Test state changes and multiple NPCs under load.",
    "refs": []
  },
  {
    "id": "spatial-optimization",
    "title": "Spatial Optimization",
    "tags": "spatial partition chunk distance culling octree optimization optimasi jarak",
    "summary": "Measure costly spatial queries and choose a bounded partition.",
    "guide": "Index relevant objects by region, update membership on movement and query nearby regions only. Handle region boundaries and removed objects; stagger distant updates. Compare query count, CPU and memory with the baseline.",
    "refs": []
  },
  {
    "id": "object-pooling",
    "title": "Object Pooling",
    "tags": "pool pooling reuse particles instances recycle objek",
    "summary": "Profile allocation-heavy short-lived objects before pooling.",
    "guide": "Use bounded pools with explicit acquire, reset and release ownership. Reset transforms, connections and state on reuse; define exhaustion behavior and cleanup. Test repeated effects, double release and memory under peak load.",
    "refs": []
  },
  {
    "id": "multiplayer-sync",
    "title": "Multiplayer Synchronization",
    "tags": "multiplayer synchronization sync replication latency server client sinkron",
    "summary": "Choose authoritative state, update frequency and reconciliation rules.",
    "guide": "Send bounded state changes, validate ownership and use sequence or version checks where necessary. Keep presentation responsive without trusting client claims; test packet delay, duplicates, late joins and disconnect recovery.",
    "refs": []
  },
  {
    "id": "procedural-quest",
    "title": "Procedural Quest",
    "tags": "quest mission objective procedural generation misi tugas",
    "summary": "Define quest templates, prerequisites and reachable objectives.",
    "guide": "Generate from valid world targets and player state with deterministic seeds where useful. Validate objective completion server-side, prevent duplicate rewards and handle disappearing targets. Test empty pools, cancellation and reconnect.",
    "refs": []
  },
  {
    "id": "accessibility",
    "title": "Accessibility",
    "tags": "accessibility accessible contrast text touch motion aksesibilitas",
    "summary": "Check readability, input alternatives and reduced-motion support.",
    "guide": "Use legible text, strong contrast, meaningful labels and sufficiently large touch targets. Do not encode essential status only by color or sound. Provide sensible motion and volume controls; verify different screen sizes and input modes.",
    "refs": []
  },
  {
    "id": "superpowers-workflow",
    "title": "Superpowers Workflow",
    "tags": "superpowers workflow planning implementation review engineering",
    "summary": "Convert the request into a small plan and observable completion criteria.",
    "guide": "Inspect the current project, choose relevant guidance, implement in bounded changes, run available tests and review regressions. Check actual results before reporting. This is an original workflow guide, not an installation of the Superpowers plugin.",
    "refs": []
  },
  {
    "id": "no-ai-slop",
    "title": "No AI Slop Design",
    "tags": "no ai slop design visual polish ui aesthetic tampilan desain",
    "summary": "Match the supplied references and establish visual hierarchy.",
    "guide": "Avoid generic gradients, excessive rounding, oversized cards and ornamental motion unless requested. Use coherent typography, spacing and materials; make interactions functional. Compare actual screenshots and remove details that do not support usability.",
    "refs": []
  },
  {
    "id": "root-cause-analysis",
    "title": "Root Cause Analysis",
    "tags": "root cause analysis bug crash diagnosis akar masalah",
    "summary": "Reproduce the symptom and collect the smallest decisive evidence.",
    "guide": "Trace the failing path, compare known-good behavior and distinguish cause from downstream symptoms. Prove the hypothesis with a targeted test, fix the underlying fault and verify the regression without hiding errors.",
    "refs": []
  },
  {
    "id": "self-audit",
    "title": "Self Audit",
    "tags": "self audit review evidence quality audit hasil",
    "summary": "Compare each requested outcome against observed evidence.",
    "guide": "Inspect the diff, actual scene and executed tests where available. Mark unverified claims explicitly; check scope, regressions, safety and performance. Resolve concrete defects before declaring completion rather than relying on self-reported progress.",
    "refs": []
  },
  {
    "id": "task-decomposition",
    "title": "Task Decomposition",
    "tags": "task decomposition planning milestones stages tahap rencana",
    "summary": "Break the task into independently verifiable changes.",
    "guide": "Identify dependencies and define a minimal vertical slice first. Group related edits, keep a concise checkpoint and verify each slice before expanding. Preserve existing work and avoid creating unnecessary parallel tasks.",
    "refs": []
  },
  {
    "id": "multi-agent-coordination",
    "title": "Multi-Agent Coordination",
    "tags": "multi agent coordination claude codex concurrent collaboration kolaborasi",
    "summary": "Identify active editors and assign non-overlapping ownership.",
    "guide": "Use explicit file or scene boundaries and short handoff notes. Inspect latest state before editing, avoid overwriting concurrent changes and coordinate merge order. Do not claim to monitor another agent without a real status source.",
    "refs": []
  },
  {
    "id": "incremental-editing",
    "title": "Incremental Editing",
    "tags": "incremental patch editing minimal diff perubahan bertahap",
    "summary": "Read the relevant existing code or hierarchy before editing.",
    "guide": "Make narrowly scoped patches that preserve unrelated behavior and native IDs. Reinspect touched paths after tool failures before retrying. Test the changed behavior and save through supported operations only when verified.",
    "refs": []
  },
  {
    "id": "context-compression",
    "title": "Context Compression",
    "tags": "context compression token budget summary hemat konteks ringkas",
    "summary": "Retain decisions, exact identifiers and unresolved evidence; omit repetition.",
    "guide": "Load only relevant guides and source sections; use bounded read batches and known hashes for repeated reads. Summarize completed work with actual evidence, not assumptions. Never compress away user constraints or needed error details.",
    "refs": []
  },
  {
    "id": "tool-selection",
    "title": "Tool Selection",
    "tags": "tool selection discovery schema mcp capability pilih alat",
    "summary": "Select the smallest available tool matching the intended operation.",
    "guide": "Inspect real schemas and required parameters; prefer read-only discovery before mutations. Avoid duplicate reads, invented tool names or unsupported actions. Check returned status and distinguish transport failure from actual execution.",
    "refs": []
  },
  {
    "id": "anti-hallucination",
    "title": "Anti-Hallucination",
    "tags": "anti hallucination accuracy evidence verification fakta akurasi",
    "summary": "Separate known facts, assumptions and unavailable information.",
    "guide": "Verify native APIs, assets, IDs and project state before using them. Do not invent test results, screenshots, saves or plugin capabilities. State uncertainty and choose a supported alternative when evidence is missing.",
    "refs": []
  },
  {
    "id": "acceptance-testing",
    "title": "Acceptance Testing",
    "tags": "acceptance testing criteria e2e qa acceptance penerimaan",
    "summary": "Translate each requirement into observable pass or fail criteria.",
    "guide": "Exercise real flows including errors, mobile input and persistence when relevant. Record actual observations and distinguish unit checks from live playtests. Do not weaken acceptance criteria to fit implementation; report blockers separately.",
    "refs": []
  },
  {
    "id": "project-completion",
    "title": "Project Completion",
    "tags": "project completion finish release handoff selesai rilis",
    "summary": "Define the required deliverables and evidence before closing work.",
    "guide": "Verify all agreed features, run available tests, check regressions and save or export through supported tools. Document remaining limitations and a concise handoff. Do not treat a successful build as proof of game behavior.",
    "refs": []
  }
] as const;
export const skillTool={name:SKILL_TOOL,description:"Lazy-load curated Roblox, 3D modeling, animation, Luau, UI, performance and engineering guidance. Search by task, then request full skill only when needed. No execution or project edits.",annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:false},inputSchema:{type:"object",properties:{query:{type:"string",description:"Short task or keywords"},id:{type:"string",description:"Exact skill ID from search"},detail:{type:"string",enum:["summary","full"],default:"summary"},limit:{type:"integer",minimum:1,maximum:5,default:3},knownHash:{type:"string",description:"Previous hash for same full or summary skill"}},additionalProperties:false}};
export function getSkillResult(args:Obj):Obj{
 if(Object.keys(args).some(k=>!["query","id","detail","limit","knownHash"].includes(k)))throw Error("Unknown skill parameter.");
 const {query,id,detail="summary",limit=3,knownHash}=args;
 if(detail!=="summary"&&detail!=="full")throw Error("detail must be summary or full.");
 if(typeof limit!=="number"||!Number.isInteger(limit)||limit<1||limit>5)throw Error("limit must be 1–5.");
 if(knownHash!==undefined&&(typeof knownHash!=="string"||! /^[a-f0-9]{64}$/.test(knownHash)))throw Error("Invalid knownHash.");
 if(id!==undefined){
  if(typeof id!=="string"||query!==undefined)throw Error("Provide a skill id or a query, not both.");
  const s=catalog.find(x=>x.id===id);if(!s)throw Error("Unknown skill ID. Search using query.");
  const result=detail==="full"?{id:s.id,title:s.title,summary:s.summary,guide:s.guide,references:s.refs}:{id:s.id,title:s.title,summary:s.summary};
  const hash=createHash("sha256").update(JSON.stringify(result)).digest("hex");
  return {version:SKILL_VERSION,hash,...(hash===knownHash?{unchanged:true}:{skill:result})};
 }
 if(detail==="full"||knownHash!==undefined)throw Error("Full detail and knownHash require an exact skill id.");
 if(query!==undefined&&(typeof query!=="string"||!query.trim()||query.length>300))throw Error("query must contain 1–300 characters.");
 if(query===undefined)return {version:SKILL_VERSION,total:catalog.length,skills:catalog.map(s=>({id:s.id,title:s.title})),hint:"Use id to load a summary or full guide."};
 const q=(query as string).toLowerCase().trim(),words=[...new Set(q.split(/[^a-z0-9]+/).filter(w=>w.length>1))];
 const ranked=catalog.map(s=>({s,score:(s.id===q?100:0)+words.reduce((n,w)=>n+((s.id+" "+s.title+" "+s.tags).toLowerCase().split(/[^a-z0-9]+/).includes(w)?3:0),0)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.s.id.localeCompare(b.s.id));
 return {version:SKILL_VERSION,total:ranked.length,skills:ranked.slice(0,limit).map(({s})=>({id:s.id,title:s.title,summary:s.summary})),hint:"Request exact id with detail=full only if useful."};
}
export function runSkill(args:Obj):Obj{return {content:[{type:"text",text:JSON.stringify(getSkillResult(args))}],isError:false};}
export function addSkillTool(tools:unknown[]):unknown[]{return tools.some(t=>t!==null&&typeof t==="object"&&(t as Obj).name===SKILL_TOOL)?tools:[...tools,skillTool];}
