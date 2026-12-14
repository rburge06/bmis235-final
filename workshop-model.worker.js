async function loadModel() {
  const { env, pipeline } = await import("./assets/vendor/sentence-model/transformers.min.js");
  const assets = new URL("./assets/vendor/", import.meta.url);
  env.allowRemoteModels = false;
  env.allowLocalModels = true;
  env.localModelPath = assets.href;
  env.backends.onnx.wasm.wasmPaths = new URL("sentence-model/", assets).href;
  env.backends.onnx.wasm.numThreads = 1;
  return pipeline("feature-extraction", "sentence-model", { device: "wasm", dtype: "q8" });
}

let extractor;
self.addEventListener("message", async ({ data: { id, sentences } }) => {
  try {
    extractor ??= loadModel();
    const embed = await extractor;
    const vectors = [];
    for (let index = 0; index < sentences.length; index += 12) {
      const encoded = await embed(sentences.slice(index, index + 12), { pooling: "mean", normalize: true });
      vectors.push(...encoded.tolist());
    }
    self.postMessage({ id, vectors });
  } catch {
    extractor = undefined;
    self.postMessage({ id, error: true });
  }
});
