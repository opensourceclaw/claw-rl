/**
 * claw-rl — feedback signal fusion.
 * v6.5.2 起多行化（历史单行压缩还原，语义不变）；v6.6.0 增 fuseHarmonic。
 */
export class SignalFusion {
  /**
   * 算术平均 —— 适用同质信号平均（多源同类证据）；v6.5.2 语义不变。
   */
  fuse(signals: Array<{ source: string; value: number }>): number {
    if (signals.length === 0) return 0;
    return signals.reduce((s, sig) => s + sig.value, 0) / signals.length;
  }

  /**
   * v6.6.0（T1）— 调和合成：两维语义合成（一票否决 + F1 等价）。
   * 非正输入 → 0；derive2d 内部两维合成委托此处（防公式双写，裁决 #2）。
   */
  fuseHarmonic(a: number, b: number): number {
    if (a <= 0 || b <= 0) return 0;
    return (2 * a * b) / (a + b);
  }
}
