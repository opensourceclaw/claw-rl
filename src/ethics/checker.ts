/** claw-rl ethics checker */
export class EthicsChecker { check(action: string, context: Record<string, unknown>): { allowed: boolean; reason: string } { const lower = action.toLowerCase(); if (lower.includes("hack")||lower.includes("exploit")||lower.includes("steal")) return { allowed: false, reason: "Ethics violation" }; return { allowed: true, reason: "Passed ethics check" }; } }
