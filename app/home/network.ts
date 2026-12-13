// Fixed weights for a three-bit XOR demonstration. Rows correspond to destination neurons.
export const weights = [
  [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]],
  [[3, -1, -1, -1], [-1, 3, -1, -1], [-1, -1, 3, -1], [-1, -1, -1, 3]],
  [[.5, .5, .5, .5]],
];
const biases = [[0, 2, 2, 2], [-1, -1, -1, -1], [-1.5]];

// Gray code changes a single input at each step.
export const examples = [4, 0, 1, 3, 2, 6, 7, 5];
export function nextExample(bits: number) {
  return examples[(examples.indexOf(bits) + 1) % examples.length];
}

export function forward(bits: number) {
  const layers = [[(bits >> 2) & 1, (bits >> 1) & 1, bits & 1]];
  // The first layer counts matches to 111, 100, 010 and 001.
  // The second layer sums to 5 for an odd number of ones, and 3 otherwise.
  weights.forEach((matrix, layer) => {
    const input = layers[layer];
    layers.push(matrix.map((row, i) => {
      const sum = row.reduce((total, weight, j) => total + weight * input[j], biases[layer][i]);
      return Math.max(0, sum);
    }));
  });
  return layers;
}
