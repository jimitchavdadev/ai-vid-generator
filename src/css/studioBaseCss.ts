export function buildStudioBaseCss(width: number, height: number): string {
  return `
html, body {
  width: ${width}px;
  height: ${height}px;
  margin: 0;
  padding: 0;
  overflow: hidden;
  background: var(--mk-bg, #070b14);
  color: var(--mk-text, #f8fafc);
  font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
  -webkit-font-smoothing: antialiased;
  text-rendering: geometricPrecision;
}
*, *::before, *::after {
  box-sizing: border-box;
  transition: none !important;
}
.stage {
  position: relative;
  width: ${width}px;
  height: ${height}px;
  overflow: hidden;
  background: var(--mk-bg, #070b14);
  perspective: 1400px;
  transform-style: preserve-3d;
}
.scene {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  pointer-events: none;
  transform-style: preserve-3d;
}
.scene-camera {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 52px 64px 76px 64px;
  transform-origin: center center;
  transform-style: preserve-3d;
}
.mk-grid {
  background-image:
    linear-gradient(to right, rgba(148, 163, 184, 0.065) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(148, 163, 184, 0.065) 1px, transparent 1px);
  background-size: 48px 48px;
}
.mk-grid-light {
  background-image:
    linear-gradient(to right, rgba(15, 23, 42, 0.055) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(15, 23, 42, 0.055) 1px, transparent 1px);
  background-size: 48px 48px;
}
.mk-dots {
  background-image: radial-gradient(rgba(148, 163, 184, 0.16) 1px, transparent 1px);
  background-size: 28px 28px;
}
.mk-vignette {
  background: radial-gradient(ellipse at center, transparent 52%, rgba(2, 6, 23, 0.58) 100%);
}
.mk-glass {
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.085), rgba(15, 23, 42, 0.78));
  border: 1px solid rgba(255, 255, 255, 0.15);
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.18);
  backdrop-filter: blur(16px);
}
.mk-card-light {
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid rgba(15, 23, 42, 0.11);
  box-shadow: 0 22px 52px rgba(15, 23, 42, 0.09), inset 0 1px 0 rgba(255, 255, 255, 0.9);
}
.mk-blueprint {
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(56, 189, 248, 0.28);
  box-shadow: 0 20px 50px rgba(2, 6, 23, 0.5), inset 0 0 0 1px rgba(56, 189, 248, 0.08);
}
.mk-tabular { font-variant-numeric: tabular-nums; }
.mk-display { letter-spacing: -0.025em; line-height: 1.08; }
.mk-body { line-height: 1.48; letter-spacing: 0; max-width: 65ch; }
.mk-eyebrow { letter-spacing: 0.06em; font-weight: 700; }
`;
}
