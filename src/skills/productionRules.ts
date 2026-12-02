/**
 * Core visual craft, typography, storytelling, and motion principles.
 * Focuses on real visual quality & clarity without imposing repetitive layouts.
 */

export const HYPERFRAMES_SPEC_RULES = `
TYPOGRAPHY, CONTRAST & CRAFT PRINCIPLES:
1. TYPOGRAPHY HIERARCHY:
   - Display headlines: bold, tight leading (line-height ~1.05–1.12, negative tracking), concise phrasing.
   - Supporting copy: clean sans readability (line-height ~1.45, max ~60ch line length, crisp contrast WCAG AA >= 4.5:1).
   - Data numerals: ALWAYS apply \`tabular-nums\` (\`font-variant-numeric: tabular-nums\`) on counters, latencies, percentages, and clocks.
2. BESPOKE VISUAL DIRECTION:
   - Choose a completely original color palette, surface language (dark editorial, warm light paper, brutalist technical, translucent HUD, soft Swiss minimal, etc.), and compositional grammar tailored authentically to the topic.
   - Zero empty unmotivated voids, zero generic repetitive boxes, zero low-contrast text.
`;

export const STORY_AND_COPY_SKILL_RULES = `
STORYTELLING & ANTI-SLOP COPYWRITING:
1. CONCRETE REAL-WORLD SPINE: Anchor every claim with a concrete real-world example, real URL/route, genuine metric from research, or relatable scenario.
2. CAUSAL BEATS: Every beat must motivate and cause the next ("which exposes...", "so moving to first-party fixes...", "cutting drop-off by..."). Vary visual staging dramatically from scene to scene.
3. NATURAL VOICE + SCANNABLE ON-SCREEN COPY: Crisp scannable on-screen text with numeric digits alongside natural, conversational spoken narration.
4. ANTI-SLOP COPYWRITING: NEVER use hollow buzzwords like "unlock", "elevate", "empower", "seamless", "cutting-edge", "revolutionary", "game-changer", "next-level", "robust", "delve", or "journey".
`;

export const HYPERFRAMES_MOTION_RULES = `
MOTION CHOREOGRAPHY PRINCIPLES:
1. ARRIVE SMOOTH, EXIT CLEAN: Smooth eased entrances (\`easeOutExpo\` / \`expo.out\`); brisk clean exits.
2. STAGGER & DEPTH: Stagger layers purposefully so the viewer's eye follows one focal beat at a time rather than everything popping simultaneously.
3. READABLE STILLNESS + LIVING MOTION: Settle headlines cleanly for effortless reading while data flows, diagrams draw, WebGL orbits, or custom SVG/UI transitions carry kinetic energy.
4. NO FORMULAIC REPETITION: Vary scene layouts, typographic scale, color emphasis, and visual devices freely across every scene.
`;
