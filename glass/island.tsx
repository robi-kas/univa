/** The only place the Liquid Glass kit is used: a pane drawn behind markup the server already sent. Built with: npm run glass */
import { render } from 'preact';
import { GlassCard } from './liquid-glass/glass-card';
// @ts-expect-error exported by glass/build.ts
import { FRAGMENT, MIX, VERTEX } from './liquid-glass/engine';

/** On a first visit the graphics driver can need seconds to prepare the glass, and the page would stand still. This has it done in the background. */
async function warm() {
  const gl = document.createElement('canvas').getContext('webgl2');
  const ready = gl?.getExtension('KHR_parallel_shader_compile');
  if (!gl || !ready) return !!gl; // nothing to wait on: the kit prepares it itself
  const shader = (type: number, source: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, source); gl.compileShader(s); return s; };
  const vertex = shader(gl.VERTEX_SHADER, VERTEX);
  const link = (source: string, attr?: number) => {
    const p = gl.createProgram()!;
    gl.attachShader(p, vertex); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, source));
    if (attr !== undefined) gl.bindAttribLocation(p, attr, 'a');
    gl.linkProgram(p); return p;
  };
  const programs = [link(FRAGMENT), link(MIX, 0)];
  while (!programs.every((p) => gl.getProgramParameter(p, ready.COMPLETION_STATUS_KHR))) {
    if (gl.isContextLost()) return false;
    await new Promise((r) => setTimeout(r, 60));
  }
  const ok = programs.every((p) => gl.getProgramParameter(p, gl.LINK_STATUS));
  // Let go of only after the kit has made its own, so the driver still has these at hand.
  setTimeout(() => gl.getExtension('WEBGL_lose_context')?.loseContext(), 10_000);
  return ok;
}

if (await warm()) for (const slot of document.querySelectorAll<HTMLElement>('[data-glass]')) {
  // The glass bends what is behind the pane, not the words on it.
  for (const el of slot.parentElement!.children) if (el !== slot) el.setAttribute('data-glass-skip', '');
  // Its white moves to the glass layer first, or the glass would show that white instead of the photo.
  slot.parentElement!.classList.add('has-glass');
  render(<GlassCard className="rounded-slot" live={slot.dataset.glass === 'live'} tint={slot.dataset.glass === 'live' ? 0.8 : 0.68} aria-hidden="true" />, slot);
}
