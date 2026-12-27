export function job<T>(data: object, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./task.worker.ts", import.meta.url));
    const finish = () => {
      worker.terminate();
      clearTimeout(timer);
      signal.removeEventListener("abort", cancel);
    };
    const cancel = () => {
      finish();
      reject(Error("Operation cancelled."));
    };
    const timer = setTimeout(() => {
      finish();
      reject(Error("Operation exceeded the 12-second limit."));
    }, 12000);
    if (signal.aborted) {
      cancel();
      return;
    }
    signal.addEventListener("abort", cancel, { once: true });
    worker.onmessage = ({ data }) => {
      finish();
      if (data.error)
        reject(Object.assign(Error(data.error), { sheets: data.sheets }));
      else resolve(data.result);
    };
    worker.onerror = () => {
      finish();
      reject(Error("The processing worker could not finish."));
    };
    worker.postMessage(data);
  });
}
