/**
 * Distilled video-production rules integrated from skills.sh:
 * - heygen-com/hyperframes (spec-driven numbers, motion craft, review gates)
 * - remotion-dev/skills (frame-deterministic math, spring physics, typography)
 */

export const HYPERFRAMES_SPEC_RULES = `
SPECIFICATION & VISUAL DIRECTION RULES (from skills.sh hyperframes + remotion):
1. NUMBERS OVER ADJECTIVES: Turn "modern/clean/sleek" into concrete specs:
   - Display headline size: 52px–76px at 720p (7%–10% of frame height), tight tracking (-0.03em), max 2 lines.
   - Body/subtitle size: 22px–28px; labels >= 16px (never tiny unreadable text).
   - Safe margins: 64px horizontal, 56px vertical; hero visual occupies >= 45% of stage area.
2. BANNED AI DEFAULTS (unless explicitly requested):
   - NEVER leave empty dark voids with tiny floating circles or a single lonely badge.
   - NEVER use raw emoji characters (🚀, ⚡) as hero graphics — use structured SVG/UI components.
   - NEVER pulse/bob headlines continuously after they land: once a title settles, hold it DEAD STILL for readability.
   - NEVER use the exact same dark-navy/cyan/purple palette for every topic — match the medium to the prompt (e.g. crisp Editorial Light/Warm Paper for storytelling/finance, Precision Blueprint for architecture, Obsidian Studio for developer tools, Emerald/Slate for data).
3. READING HOLD BUDGET:
   - A line viewers read needs ~0.5s + 0.25s per word; keep copy punchy (3–7 words per headline, <=10 words per subtitle).
`;

export const HYPERFRAMES_MOTION_RULES = `
MOTION CHOREOGRAPHY RULES (from skills.sh hyperframes + remotion):
1. ARRIVE SLOW, LEAVE CLEAN: Use long-tail easeOutExpo / easeOutCubic on arrivals (0.45–0.65s); exits are 40% shorter (0.22–0.3s) using easeInQuad/easeInOutQuad.
2. OVERLAP & STAGGER: Secondary cards/charts start when the headline is 35–50% settled (0.12–0.2s offset); stagger list/card items by 0.08–0.14s.
3. ONE HERO MOVE PER SCENE: Do not bounce every element on one curve. Let the centerpiece (chart drawing, network packet flow, comparison bars, terminal typing, or gauge sweep) own the motion while headlines land still.
4. VARY TITLE ENTRANCES: Mix masked word slide-up ("mask-up"), optical de-blur ("blur-in"), and ink-contrast sweep ("ink-sweep") across scenes.
5. DETERMINISTIC PURE RENDERING: Every visual property MUST be computed strictly as a pure function of \`t\` inside \`window.renderAtTime(t)\`.
`;
