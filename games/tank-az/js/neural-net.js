// Pure JavaScript Feed-Forward Neural Network (MLP) + Neuroevolution + Backprop for AZ Tank 4P

export const NN_TOPOLOGY = [20, 16, 10, 3];
export const BRAIN_STORAGE_KEY = 'azTankNeuralBrain_v2';

function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
}

// Box-Muller Gaussian random sample N(0, 1)
function gaussianRandom() {
    let u = 0;
    let v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

export class NeuralNet {
    constructor(layerSizes = NN_TOPOLOGY) {
        this.layerSizes = [...layerSizes];
        this.weights = [];
        this.biases = [];
        this.lastActivations = this.layerSizes.map((sz) => new Float32Array(sz));

        for (let l = 0; l < this.layerSizes.length - 1; l++) {
            const inSize = this.layerSizes[l];
            const outSize = this.layerSizes[l + 1];
            const limit = Math.sqrt(6 / (inSize + outSize));

            const w = new Float32Array(outSize * inSize);
            for (let i = 0; i < w.length; i++) {
                w[i] = (Math.random() * 2 - 1) * limit;
            }
            const b = new Float32Array(outSize);
            for (let i = 0; i < b.length; i++) {
                b[i] = (Math.random() * 2 - 1) * 0.1;
            }
            this.weights.push(w);
            this.biases.push(b);
        }
    }

    forward(inputs) {
        const inAct = this.lastActivations[0];
        for (let i = 0; i < inAct.length; i++) {
            inAct[i] = Number.isFinite(inputs[i]) ? inputs[i] : 0;
        }

        for (let l = 0; l < this.weights.length; l++) {
            const inSize = this.layerSizes[l];
            const outSize = this.layerSizes[l + 1];
            const prev = this.lastActivations[l];
            const next = this.lastActivations[l + 1];
            const w = this.weights[l];
            const b = this.biases[l];

            for (let j = 0; j < outSize; j++) {
                let sum = b[j];
                const rowOffset = j * inSize;
                for (let i = 0; i < inSize; i++) {
                    sum += w[rowOffset + i] * prev[i];
                }
                next[j] = Math.tanh(sum);
            }
        }

        return this.lastActivations[this.lastActivations.length - 1];
    }

    // Supervised MSE backpropagation step for Imitation Learning warm-start
    trainStep(inputs, targets, lr = 0.008) {
        const out = this.forward(inputs);
        const numWeightLayers = this.weights.length;

        const deltas = new Array(numWeightLayers);
        const outLayerIdx = numWeightLayers - 1;
        const outSize = this.layerSizes[outLayerIdx + 1];
        deltas[outLayerIdx] = new Float32Array(outSize);

        let mse = 0;
        for (let j = 0; j < outSize; j++) {
            const err = out[j] - targets[j];
            mse += err * err;
            const dTanh = 1 - out[j] * out[j];
            deltas[outLayerIdx][j] = clamp(err * dTanh, -1, 1);
        }

        // Backpropagate deltas to hidden layers using pre-update weights
        for (let l = outLayerIdx - 1; l >= 0; l--) {
            const curSize = this.layerSizes[l + 1];
            const nextSize = this.layerSizes[l + 2];
            const act = this.lastActivations[l + 1];
            const nextW = this.weights[l + 1];
            const nextDelta = deltas[l + 1];
            const curDelta = new Float32Array(curSize);

            for (let i = 0; i < curSize; i++) {
                let sumErr = 0;
                for (let k = 0; k < nextSize; k++) {
                    sumErr += nextW[k * curSize + i] * nextDelta[k];
                }
                const dTanh = 1 - act[i] * act[i];
                curDelta[i] = clamp(sumErr * dTanh, -1, 1);
            }
            deltas[l] = curDelta;
        }

        // Apply gradient updates
        for (let l = 0; l < numWeightLayers; l++) {
            const inSize = this.layerSizes[l];
            const outLen = this.layerSizes[l + 1];
            const prevAct = this.lastActivations[l];
            const delta = deltas[l];
            const w = this.weights[l];
            const b = this.biases[l];

            for (let j = 0; j < outLen; j++) {
                const dj = delta[j];
                b[j] = clamp(b[j] - lr * dj, -6, 6);
                const rowOffset = j * inSize;
                for (let i = 0; i < inSize; i++) {
                    const grad = clamp(dj * prevAct[i], -1, 1);
                    w[rowOffset + i] = clamp(w[rowOffset + i] - lr * grad, -6, 6);
                }
            }
        }

        return mse / outSize;
    }

    clone() {
        const copy = new NeuralNet(this.layerSizes);
        for (let l = 0; l < this.weights.length; l++) {
            copy.weights[l].set(this.weights[l]);
            copy.biases[l].set(this.biases[l]);
        }
        return copy;
    }

    static crossover(parentA, parentB) {
        const child = new NeuralNet(parentA.layerSizes);
        const useBlend = Math.random() < 0.25;

        for (let l = 0; l < child.weights.length; l++) {
            const wA = parentA.weights[l];
            const wB = parentB.weights[l];
            const wC = child.weights[l];
            for (let i = 0; i < wC.length; i++) {
                if (useBlend) {
                    const alpha = Math.random();
                    wC[i] = wA[i] * alpha + wB[i] * (1 - alpha);
                } else {
                    wC[i] = Math.random() < 0.5 ? wA[i] : wB[i];
                }
            }

            const bA = parentA.biases[l];
            const bB = parentB.biases[l];
            const bC = child.biases[l];
            for (let i = 0; i < bC.length; i++) {
                bC[i] = Math.random() < 0.5 ? bA[i] : bB[i];
            }
        }
        return child;
    }

    mutate(rate = 0.12, sigma = 0.22) {
        for (let l = 0; l < this.weights.length; l++) {
            const w = this.weights[l];
            for (let i = 0; i < w.length; i++) {
                if (Math.random() < rate) {
                    w[i] = clamp(w[i] + gaussianRandom() * sigma, -5, 5);
                }
            }
            const b = this.biases[l];
            for (let i = 0; i < b.length; i++) {
                if (Math.random() < rate) {
                    b[i] = clamp(b[i] + gaussianRandom() * sigma * 0.75, -5, 5);
                }
            }
        }
        return this;
    }

    toJSON() {
        return {
            layerSizes: [...this.layerSizes],
            weights: this.weights.map((arr) => Array.from(arr, (v) => Number(v.toFixed(5)))),
            biases: this.biases.map((arr) => Array.from(arr, (v) => Number(v.toFixed(5))))
        };
    }

    static fromJSON(data) {
        if (!data || !Array.isArray(data.layerSizes) || !Array.isArray(data.weights) || !Array.isArray(data.biases)) {
            throw new Error('Invalid NeuralNet JSON structure.');
        }
        if (
            data.layerSizes.length !== NN_TOPOLOGY.length ||
            data.layerSizes.some((sz, idx) => sz !== NN_TOPOLOGY[idx])
        ) {
            throw new Error(`Topology mismatch: expected [${NN_TOPOLOGY.join(',')}].`);
        }

        const net = new NeuralNet(data.layerSizes);
        if (data.weights.length !== net.weights.length || data.biases.length !== net.biases.length) {
            throw new Error('Layer count mismatch in NeuralNet JSON.');
        }

        for (let l = 0; l < net.weights.length; l++) {
            const srcW = data.weights[l];
            const srcB = data.biases[l];
            if (!Array.isArray(srcW) || srcW.length !== net.weights[l].length) {
                throw new Error(`Weight array length mismatch at layer ${l}.`);
            }
            if (!Array.isArray(srcB) || srcB.length !== net.biases[l].length) {
                throw new Error(`Bias array length mismatch at layer ${l}.`);
            }
            for (let i = 0; i < srcW.length; i++) {
                if (!Number.isFinite(srcW[i])) throw new Error(`Non-finite weight at layer ${l}[${i}].`);
                net.weights[l][i] = srcW[i];
            }
            for (let i = 0; i < srcB.length; i++) {
                if (!Number.isFinite(srcB[i])) throw new Error(`Non-finite bias at layer ${l}[${i}].`);
                net.biases[l][i] = srcB[i];
            }
        }
        return net;
    }
}

export function createDefaultSeededBrain() {
    return new NeuralNet(NN_TOPOLOGY);
}

export function saveBrainState(state) {
    if (typeof localStorage === 'undefined') return false;
    try {
        const payload = {
            version: 1,
            generation: state.generation || 0,
            bestFitness: Number((state.bestFitness || 0).toFixed(2)),
            avgFitness: Number((state.avgFitness || 0).toFixed(2)),
            totalMatches: state.totalMatches || 0,
            history: Array.isArray(state.history) ? state.history.slice(-100) : [],
            brain: state.brain instanceof NeuralNet ? state.brain.toJSON() : state.brain
        };
        localStorage.setItem(BRAIN_STORAGE_KEY, JSON.stringify(payload));
        return true;
    } catch (_) {
        return false;
    }
}

export function loadBrainState() {
    if (typeof localStorage === 'undefined') return null;
    try {
        const raw = localStorage.getItem(BRAIN_STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || !parsed.brain) return null;
        const net = NeuralNet.fromJSON(parsed.brain);
        return {
            version: parsed.version || 1,
            generation: Number(parsed.generation) || 0,
            bestFitness: Number(parsed.bestFitness) || 0,
            avgFitness: Number(parsed.avgFitness) || 0,
            totalMatches: Number(parsed.totalMatches) || 0,
            history: Array.isArray(parsed.history) ? parsed.history : [],
            brain: net
        };
    } catch (_) {
        return null;
    }
}

export function clearBrainState() {
    if (typeof localStorage === 'undefined') return;
    try {
        localStorage.removeItem(BRAIN_STORAGE_KEY);
    } catch (_) {}
}
