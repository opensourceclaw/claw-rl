/** claw-rl Pareto Optimization — TS migration */
export interface ParetoPoint {
  x: number; // e.g., performance
  y: number; // e.g., cost
  id: string;
  metadata: Record<string, unknown>;
}

export class ParetoFrontier {
  private points: ParetoPoint[] = [];

  /** Add a point (keeps only non-dominated) */
  add(point: ParetoPoint): boolean {
    // Check if dominated by existing points
    const dominated = this.points.some(
      (p) => p.x >= point.x && p.y >= point.y && (p.x > point.x || p.y > point.y)
    );
    if (dominated) return false;

    // Remove points dominated by new point
    this.points = this.points.filter(
      (p) => !(point.x >= p.x && point.y >= p.y && (point.x > p.x || point.y > p.y))
    );

    this.points.push(point);
    return true;
  }

  /** Get the Pareto frontier */
  frontier(): ParetoPoint[] {
    return [...this.points].sort((a, b) => b.x - a.x);
  }

  /** Get the point closest to the utopia point */
  closestTo(x: number, y: number): ParetoPoint | null {
    if (this.points.length === 0) return null;
    let best: ParetoPoint | null = null;
    let bestDist = Infinity;
    for (const p of this.points) {
      const dist = Math.sqrt((p.x - x) ** 2 + (p.y - y) ** 2);
      if (dist < bestDist) { bestDist = dist; best = p; }
    }
    return best;
  }

  get size(): number { return this.points.length; }

  reset(): void { this.points = []; }
}
