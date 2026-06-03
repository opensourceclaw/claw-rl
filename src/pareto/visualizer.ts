/** claw-rl pareto visualizer */
export class ParetoVisualizer { plot(points: Array<{ x: number; y: number; label: string }>): string { const lines = ["Pareto Frontier:"]; for (const p of points) lines.push(`  ${p.label}: (${p.x}, ${p.y})`); return lines.join("\n"); } }
