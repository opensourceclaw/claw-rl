// claw-rl v5.6.0 — MetaLearner (MAML-inspired gradient-based meta-learning)
// Learns a prior initialization θ so new tasks can be learned from few examples.

export interface TaskBatch {
  taskId: string;
  domain: string;
  supportSet: Array<{ input: number[]; output: number }>;
  querySet: Array<{ input: number[]; output: number }>;
}

export interface MetaParameters {
  weights1: number[][];   // inputDim × hiddenDim
  biases1: number[];      // hiddenDim
  weights2: number[][];   // hiddenDim × outputDim
  biases2: number[];      // outputDim
  learningRate: number;
  adaptationRate: number;
}

export interface MetaTrainResult {
  steps: number;
  initialLoss: number;
  finalLoss: number;
  lossHistory: number[];
  taskCount: number;
}

/** Simple seedable linear congruential generator (LCG). */
function createRng(seed: number) {
  let s = seed;
  return () => { s = (s * 1664525 + 1013904223) & 0xffffffff; return (s >>> 0) / 0xffffffff; };
}

export class MetaLearner {
  private metaParams: MetaParameters;
  taskCount = 0;
  readonly inputDim: number;
  readonly hiddenDim: number;
  readonly outputDim: number;

  constructor(inputDim = 4, hiddenDim = 16, outputDim = 1) {
    this.inputDim = inputDim;
    this.hiddenDim = hiddenDim;
    this.outputDim = outputDim;

    const rng = createRng(42);
    const w1: number[][] = [];
    for (let i = 0; i < inputDim; i++) {
      w1.push([]);
      for (let j = 0; j < hiddenDim; j++) w1[i].push(rng() * 0.1 - 0.05);
    }
    const b1 = new Array(hiddenDim).fill(0).map(() => rng() * 0.1 - 0.05);
    const w2: number[][] = [];
    for (let i = 0; i < hiddenDim; i++) {
      w2.push([]);
      for (let j = 0; j < outputDim; j++) w2[i].push(rng() * 0.1 - 0.05);
    }
    const b2 = new Array(outputDim).fill(0).map(() => rng() * 0.1 - 0.05);

    this.metaParams = { weights1: w1, biases1: b1, weights2: w2, biases2: b2, learningRate: 0.001, adaptationRate: 0.01 };
  }

  private cloneParams(p: MetaParameters): MetaParameters {
    return {
      weights1: p.weights1.map((row) => [...row]),
      biases1: [...p.biases1],
      weights2: p.weights2.map((row) => [...row]),
      biases2: [...p.biases2],
      learningRate: p.learningRate,
      adaptationRate: p.adaptationRate,
    };
  }

  private forward(input: number[], p: MetaParameters): number {
    // Hidden layer: ReLU(W1^T · x + b1)
    const hidden = new Array(this.hiddenDim).fill(0);
    for (let j = 0; j < this.hiddenDim; j++) {
      let sum = p.biases1[j];
      for (let i = 0; i < this.inputDim; i++) sum += input[i] * p.weights1[i][j];
      hidden[j] = Math.max(0, sum); // ReLU
    }
    // Output layer: sigmoid(W2^T · h + b2)
    let out = p.biases2[0];
    for (let j = 0; j < this.hiddenDim; j++) out += hidden[j] * p.weights2[j][0];
    return 1 / (1 + Math.exp(-Math.min(Math.max(out, -10), 10))); // sigmoid
  }

  private computeLoss(examples: Array<{ input: number[]; output: number }>, p: MetaParameters): number {
    let loss = 0;
    for (const ex of examples) {
      const pred = this.forward(ex.input, p);
      const eps = 1e-7;
      loss += -(ex.output * Math.log(pred + eps) + (1 - ex.output) * Math.log(1 - pred + eps));
    }
    return loss / examples.length;
  }

  private innerLoop(params: MetaParameters, support: Array<{ input: number[]; output: number }>, steps: number): MetaParameters {
    const adapted = this.cloneParams(params);
    for (let s = 0; s < steps; s++) {
      for (const ex of support) {
        const pred = this.forward(ex.input, adapted);
        const error = pred - ex.output;
        const lr = params.adaptationRate;
        // Simplified gradient: adjust weights toward reducing error
        for (let i = 0; i < this.inputDim; i++) {
          for (let j = 0; j < this.hiddenDim; j++) {
            const hinge = adapted.weights1[i][j] * ex.input[i];
            adapted.weights1[i][j] -= lr * error * Math.sign(hinge) * 0.1;
          }
        }
        for (let j = 0; j < this.hiddenDim; j++) {
          adapted.biases1[j] -= lr * error * 0.01;
          adapted.weights2[j][0] -= lr * error * 0.1;
        }
        adapted.biases2[0] -= lr * error * 0.1;
      }
    }
    return adapted;
  }

  metaTrain(batches: TaskBatch[], steps = 10): MetaTrainResult {
    const lossHistory: number[] = [];
    let initialLoss = 0;

    for (let s = 0; s < steps; s++) {
      let totalLoss = 0;
      const deltaW1 = this.metaParams.weights1.map((row) => new Array(row.length).fill(0));
      const deltaB1 = new Array(this.hiddenDim).fill(0);
      const deltaW2 = this.metaParams.weights2.map((row) => new Array(row.length).fill(0));
      const deltaB2 = new Array(this.outputDim).fill(0);

      for (const batch of batches) {
        const adapted = this.innerLoop(this.metaParams, batch.supportSet, 3);
        const loss = this.computeLoss(batch.querySet, adapted);
        totalLoss += loss;

        for (let i = 0; i < this.inputDim; i++)
          for (let j = 0; j < this.hiddenDim; j++)
            deltaW1[i][j] += (adapted.weights1[i][j] - this.metaParams.weights1[i][j]);
        for (let j = 0; j < this.hiddenDim; j++) {
          deltaB1[j] += (adapted.biases1[j] - this.metaParams.biases1[j]);
          deltaW2[j][0] += (adapted.weights2[j][0] - this.metaParams.weights2[j][0]);
        }
        deltaB2[0] += (adapted.biases2[0] - this.metaParams.biases2[0]);
      }

      const avgLoss = totalLoss / batches.length;
      lossHistory.push(avgLoss);
      if (s === 0) initialLoss = avgLoss;

      const lr = this.metaParams.learningRate / batches.length;
      for (let i = 0; i < this.inputDim; i++)
        for (let j = 0; j < this.hiddenDim; j++)
          this.metaParams.weights1[i][j] -= lr * deltaW1[i][j];
      for (let j = 0; j < this.hiddenDim; j++) {
        this.metaParams.biases1[j] -= lr * deltaB1[j];
        this.metaParams.weights2[j][0] -= lr * deltaW2[j][0];
      }
      this.metaParams.biases2[0] -= lr * deltaB2[0];

      this.taskCount += batches.length;
    }

    return {
      steps,
      initialLoss,
      finalLoss: lossHistory[lossHistory.length - 1],
      lossHistory,
      taskCount: batches.length,
    };
  }

  initializeForTask(): { weights1: number[][]; biases1: number[]; weights2: number[][]; biases2: number[] } {
    const p = this.cloneParams(this.metaParams);
    return { weights1: p.weights1, biases1: p.biases1, weights2: p.weights2, biases2: p.biases2 };
  }

  getMetaParams(): MetaParameters {
    return this.cloneParams(this.metaParams);
  }

  getStats(): { taskCount: number; inputDim: number; hiddenDim: number; outputDim: number } {
    return { taskCount: this.taskCount, inputDim: this.inputDim, hiddenDim: this.hiddenDim, outputDim: this.outputDim };
  }
}
