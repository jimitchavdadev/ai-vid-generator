/**
 * Phase-specific video production skill rules distilled from skills.sh:
 * - Phase 1 (Spec): heygen-com/hyperframes (spec.md) + nextlevelbuilder/ui-ux-pro-max
 * - Phase 2 (Story & Copy): heygen-com/hyperframes (story.md) + wshobson/agents/data-storytelling
 *   + miqdadbadjuber/anti-slop/antislop-copywriting + coreyhaines31/marketingskills/copywriting
 * - Phase 3 (Storyboard & Motion): 101-skills/superpowers/storyboard-creation + hyperframes (motion.md) + remotion-dev/skills
 * - Phase 4 (HTML/Tailwind/GSAP): wshobson/agents/tailwind-design-system + hyperframes (runtimes.md)
 */

export const HYPERFRAMES_SPEC_RULES = `
SPECIFICATION & VISUAL DIRECTION (skills.sh: hyperframes/spec + ui-ux-pro-max):
1. NUMBERS OVER ADJECTIVES: Turn "modern/clean/sleek" into concrete specs:
   - Display headline size: 52px–72px at 720p (7%–10% of frame height), tracking -0.03em, max 2 lines.
   - Narrative/body copy: 20px–26px, high contrast, readable in 1 glance.
   - Safe margins: 64px horizontal, 56px vertical; centerpiece fills >= 45% of stage area.
2. BANNED AI DEFAULTS:
   - NEVER leave empty voids, raw emoji icons, or generic 3-card-only feature lists with no story.
   - Match surface medium & palette to the subject (editorial warm paper, blueprint grid, obsidian dev studio, fintech slate).
`;

export const STORY_AND_COPY_SKILL_RULES = `
STORYTELLING & ANTI-SLOP COPYWRITING (skills.sh: hyperframes/story + data-storytelling + antislop-copywriting):
1. ONE WORKED EXAMPLE SPINE: Never write a feature tour or slogan slideshow. Pick ONE concrete subject (a single API request, a $3.85 coffee purchase, PR #412, an order query) and carry it from Hook -> Conflict -> Mechanism -> Climax -> Resolution.
2. CAUSAL BEATS (Setup -> Conflict -> Resolution): Each beat MUST cause the next ("so...", "instead...", "which cuts..."). Never repeat the same chart/visual idea twice.
3. VISUAL NARRATION (SILENT VIDEO): Write a clear, informative 10–18 word \`visualNarration\` sentence per beat that explains the *why* and *how* on screen—so a viewer watching without sound understands the full story.
4. ANTI-SLOP COPYWRITING (STRICTLY BANNED WORDS):
   - NEVER use hollow AI buzzwords: "unlock", "elevate", "empower", "seamless", "cutting-edge", "revolutionary", "game-changer", "next-level", "robust", "delve", "landscape", "journey", "performance unlocked", "future of X".
   - Use plain, concrete verbs and verifiable facts/numbers traced to the prompt (mark illustrative example numbers clearly if invented for demonstration).
5. READING HOLD BUDGET: Estimate \`0.5s + 0.25s * wordCount\` so every line stays on screen long enough to read comfortably.
`;

export const HYPERFRAMES_MOTION_RULES = `
MOTION CHOREOGRAPHY (skills.sh: hyperframes/motion + remotion-best-practices):
1. ARRIVE SLOW, LEAVE CLEAN: Long-tail easeOutExpo / expo.out on arrivals (0.45–0.6s); exits 40% shorter (0.22–0.3s).
2. OVERLAP & STAGGER: Visual centerpiece starts when headline is ~40% settled; stagger KPI/feature cards by 0.08–0.12s.
3. READABLE STILLNESS: Once a headline or narration card lands, hold it STILL while the centerpiece (chart draw, packet flow, terminal stream, gauge sweep) carries the motion.
4. VARY TITLE ENTRANCES & ARCHETYPES: Vary \`mask-up\`, \`blur-in\`, and \`ink-sweep\` across scenes, and NEVER reuse the same centerpiece archetype twice in one film.
`;
