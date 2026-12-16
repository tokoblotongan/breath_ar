import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

const VERSION = '1.2.0';
const WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/wasm`;
const FACE_MODEL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

const WANTED = [10, 152, 234, 454, 98, 327, 13, 14, 61, 291];

export interface WorkerRequest {
  type: 'frame';
  bitmap: ImageBitmap;
  ts: number;
}

export type WorkerResponse =
  | { type: 'ready' }
  | { type: 'error'; message: string }
  | {
      type: 'result';
      ts: number;
      found: boolean;
      points: { id: number; x: number; y: number }[] | null;
      ms: number;
    };

interface WorkerGlobal {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage: (message: WorkerResponse, transfer?: Transferable[]) => void;
  ModuleFactory?: unknown;
}

const workerSelf = self as unknown as WorkerGlobal;

let landmarker: FaceLandmarker | null = null;
let lastTs = 0;

async function init() {
  const fileset = await FilesetResolver.forVisionTasks(WASM_URL, true);

  async function setFactory() {
    const mod = await import(/* @vite-ignore */ fileset.wasmLoaderPath);
    workerSelf.ModuleFactory = mod.default;
  }

  let lm: FaceLandmarker;
  try {
    await setFactory();
    lm = await FaceLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: FACE_MODEL, delegate: 'GPU' },
      runningMode: 'VIDEO',
      numFaces: 1,
      canvas: new OffscreenCanvas(1, 1),
    });
  } catch {
    await setFactory();
    lm = await FaceLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: FACE_MODEL, delegate: 'CPU' },
      runningMode: 'VIDEO',
      numFaces: 1,
      canvas: new OffscreenCanvas(1, 1),
    });
  }
  landmarker = lm;
  workerSelf.postMessage({ type: 'ready' });
}

init().catch((e: unknown) => {
  const message = e instanceof Error ? e.message : String(e);
  workerSelf.postMessage({ type: 'error', message });
});

workerSelf.onmessage = (ev: MessageEvent<WorkerRequest>) => {
  const msg = ev.data;
  if (msg.type !== 'frame') return;
  const { bitmap, ts } = msg;

  if (!landmarker) {
    bitmap.close();
    const out: WorkerResponse = {
      type: 'result',
      ts,
      found: false,
      points: null,
      ms: 0,
    };
    workerSelf.postMessage(out);
    return;
  }

  const t0 = performance.now();
  let found = false;
  let points: { id: number; x: number; y: number }[] | null = null;

  try {
    let tsUse = ts;
    if (tsUse <= lastTs) tsUse = lastTs + 1;
    lastTs = tsUse;
    const res = landmarker.detectForVideo(bitmap, tsUse);
    if (res.faceLandmarks && res.faceLandmarks.length > 0) {
      const fm = res.faceLandmarks[0];
      found = true;
      points = WANTED.map((id) => ({
        id,
        x: fm[id].x,
        y: fm[id].y,
      }));
    }
  } catch {
    found = false;
    points = null;
  } finally {
    bitmap.close();
  }

  const ms = performance.now() - t0;
  const out: WorkerResponse = { type: 'result', ts, found, points, ms };
  workerSelf.postMessage(out);
};
