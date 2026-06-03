// claw-rl v5.6.0 — FastAdapter (few-shot adaptation using meta-learned initialization)

import { MetaLearner } from "./learner";

export interface AdaptationResult {
  adaptedWeights1: number[][];
  adaptedBiases1: number[];
  adaptedWeights2: number[][];
  adaptedBiases2: number[];
  adaptationSteps: number;
  finalLoss: number;
  converged: boolean;
  durationMs: number;
}

export class FastAdapter {
  private metaLearner: MetaLearner;
  private readonly innerLR: number;
  private readonly maxSteps: number;

  constructor(metaLearner: MetaLearner, innerLR = 0.01, maxSteps = 5) {
    this.metaLearner = metaLearner;
    this.innerLR = innerLR;
    this.maxSteps = maxSteps;
  }

  adapt(supportSet: Array<{ input: number[]; output: number }>): AdaptationResult {
    const start = Date.now();
    const init = this.metaLearner.initializeForTask();
    const w1 = init.weights1;
    const b1 = init.biases1;
    const w2 = init.weights2;
    const b2 = init.biases2;
    const inDim = this.metaLearner.inputDim;
    const hidDim = this.metaLearner.hiddenDim;

    let prevLoss = Infinity;
    let steps = 0;
    let converged = false;

    for (let step = 0; step < this.maxSteps; step++) {
      // Forward pass
      const preds: number[] = [];
      for (const ex of supportSet) {
        const hidden = new Array(hidDim).fill(0);
        for (let j = 0; j < hidDim; j++) {
          let sum = b1[j];
          for (let i = 0; i < inDim; i++) sum += ex.input[i] * w1[i][j];
          hidden[j] = Math.max(0, sum);
        }
        let out = b2[0];
        for (let j = 0; j < hidDim; j++) out += hidden[j] * w2[j][0];
        preds.push(1 / (1 + Math.exp(-Math.min(Math.max(out, -10), 10))));
      }

      // Loss
      let loss = 0;
      for (let k = 0; k < supportSet.length; k++) {
        const eps = 1e-7;
        loss += -(supportSet[k].output * Math.log(preds[k] + eps) + (1 - supportSet[k].output) * Math.log(1 - preds[k] + eps));
      }
      loss /= supportSet.length;

      if (Math.abs(prevLoss - loss) < 0.001) {
        converged = true;
        steps = step + 1;
        break;
      }
      prevLoss = loss;

      // Gradient step: adjust weights toward correct predictions
      for (let k = 0; k < supportSet.length; k++) {
        const error = preds[k] - supportSet[k].output;
        const ex = supportSet[k];
        for (let i = 0; i < inDim; i++)
          for (let j = 0; j < hidDim; j++)
            w1[i][j] -= this.innerLR * error * ex.input[i] * 0.1;
        for (let j = 0; j < hidDim; j++) {
          b1[j] -= this.innerLR * error * 0.01;
          w2[j][0] -= this.innerLR * error * 0.1;
        }
        b2[0] -= this.innerLR * error * 0.1;
      }
      steps = step + 1;
    }

    return {
      adaptedWeights1: w1,
      adaptedBiases1: b1,
      adaptedWeights2: w2,
      adaptedBiases2: b2,
      adaptationSteps: steps,
      finalLoss: prevLoss,
      converged,
      durationMs: Date.now() - start,
    };
  }

  predict(input: number[], w1: number[][], b1: number[], w2: number[][], b2: number[]): number {
    const inDim = this.metaLearner.inputDim;
    const hidDim = this.metaLearner.hiddenDim;
    const hidden = new Array(hidDim).fill(0);
    for (let j = 0; j < hidDim; j++) {
      let sum = b1[j];
      for (let i = 0; i < inDim; i++) sum += input[i] * w1[i][j];
      hidden[j] = Math.max(0, sum);
    }
    let out = b2[0];
    for (let j = 0; j < hidDim; j++) out += hidden[j] * w2[j][0];
    return 1 / (1 + Math.exp(-Math.min(Math.max(out, -10), 10)));
  }
}
