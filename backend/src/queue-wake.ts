// The Render service runs one API and worker together. Separate worker
// processes still poll because an in-memory signal cannot cross processes.
export function createQueueWake() {
  let pending = false;
  let resume: (() => void) | undefined;
  return {
    notify() {
      if (resume) resume();
      else pending = true;
    },
    async wait(ms: number) {
      if (pending) {
        pending = false;
        return;
      }
      await new Promise<void>((resolve) => {
        const done = () => {
          clearTimeout(timer);
          resume = undefined;
          resolve();
        };
        const timer = setTimeout(done, ms);
        resume = done;
      });
    },
  };
}

export const queueWake = createQueueWake();
export let sharedServer = false;
export function markServerReady() {
  sharedServer = true;
}
