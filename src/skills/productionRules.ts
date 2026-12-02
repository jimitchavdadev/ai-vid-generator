/**
 * Phase-specific video production skill rules distilled from skills.sh:
 * - Phase 1 (Spec & Typography): heygen-com/hyperframes (spec.md, look.md)
 *   + jakubkrehel/skills/better-typography + nextlevelbuilder/ui-ux-pro-max
 * - Phase 2 (Story & Copy): heygen-com/hyperframes (story.md) + wshobson/agents/data-storytelling
 *   + miqdadbadjuber/anti-slop/antislop-copywriting + coreyhaines31/marketingskills/copywriting
 * - Phase 3 (Storyboard & Motion): 101-skills/superpowers/storyboard-creation + hyperframes (motion.md) + remotion-dev/skills
 * - Phase 4 (HTML/Tailwind/GSAP/3D): wshobson/agents/tailwind-design-system + cloudai-x/threejs-skills
 */

export const HYPERFRAMES_SPEC_RULES = `
SPECIFICATION, TYPOGRAPHY & LOOK MEDIUM (skills.sh: hyperframes/spec+look + better-typography + ui-ux-pro-max):
1. TYPOGRAPHY SCALE (better-typography):
   - Display headlines: 52px–72px at 720p base (unitless line-height 1.08, tracking -0.025em, max 2 lines).
   - Narrative/body copy: 20px–24px (unitless line-height 1.48, tracking 0, max 65ch width, weight >= 400).
   - Eyebrow/labels: >= 12px uppercase tracking 0.06em, weight 700; ALWAYS use \`tabular-nums\` on changing counters/metrics.
2. LOOK MEDIUMS (pick one fitting the prompt, ensure WCAG AA contrast):
   - Obsidian Glass Studio: #060913 ground, #0f172a surface, crisp cyan/indigo accents, #f8fafc text.
   - Warm Editorial Paper: #FAF8F3 ground, #FFFFFF surface, deep slate #0F172A text, cobalt/amber accents.
   - Precision Blueprint Grid: #081226 ground, #0D1B35 surface, #38BDF8 blueprint strokes, #E2E8F0 text.
   - Emerald Fintech Slate: #07110E ground, #0F1F1A surface, #10B981 primary, #F59E0B accent, #F8FAFC text.
3. BANNED DEFAULTS: NEVER leave empty voids, raw emoji hero icons, or unreadable low-contrast text.
`;

export const STORY_AND_COPY_SKILL_RULES = `
STORYTELLING & ANTI-SLOP COPYWRITING (skills.sh: hyperframes/story + data-storytelling + antislop-copywriting):
1. ONE WORKED EXAMPLE SPINE: Pick ONE concrete subject (e.g. GET /v1/orders, a $3.85 coffee round-up, PR #412) and carry it Hook -> Conflict -> Mechanism -> Climax -> Resolution.
2. CAUSAL BEATS: Each beat MUST cause the next ("so...", "instead...", "which drops..."). Never repeat the same chart/visual archetype twice.
3. VISUAL & SPOKEN NARRATION: Write a crisp 8–14 word \`visualNarration\` AND a natural 10–18 word \`spokenNarration\` per beat.
4. ANTI-SLOP COPYWRITING (BANNED WORDS): NEVER use "unlock", "elevate", "empower", "seamless", "cutting-edge", "revolutionary", "game-changer", "next-level", "robust", "delve", "landscape", "journey", "performance unlocked".
5. READING HOLD BUDGET: Estimate \`0.5s + 0.25s * wordCount\`.
`;

export const HYPERFRAMES_MOTION_RULES = `
MOTION CHOREOGRAPHY (skills.sh: hyperframes/motion + remotion-best-practices + threejs-animation):
1. ARRIVE SLOW, LEAVE CLEAN: Long-tail easeOutExpo / expo.out on arrivals (0.45–0.6s); exits 40% shorter (0.22–0.3s).
2. OVERLAP & STAGGER: Visual centerpiece starts when headline is ~40% settled; stagger cards by 0.08–0.12s.
3. READABLE STILLNESS: Once a headline or narration card lands, hold it STILL while charts, 3D rigs, packets, or terminals carry the motion.
4. VARY TITLE ENTRANCES & ARCHETYPES: Mix \`mask-up\`, \`blur-in\`, and \`ink-sweep\` across scenes; never repeat a centerpiece archetype.
`;
