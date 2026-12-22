import {afterEach, expect, it, vi} from "vitest";
import {createQueueWake} from "../src/queue-wake";

afterEach(()=>{vi.useRealTimers()});
it("remembers work submitted between the database check and idle wait",async()=>{
  vi.useFakeTimers();
  const queue=createQueueWake();
  queue.notify();
  queue.notify();
  await queue.wait(60000);
  expect(vi.getTimerCount()).toBe(0);
  const waiting=queue.wait(60000);
  expect(vi.getTimerCount()).toBe(1);
  queue.notify();
  await waiting;
  expect(vi.getTimerCount()).toBe(0);
});
it("rechecks the database if the signal was lost",async()=>{
  vi.useFakeTimers();
  const queue=createQueueWake();
  const waiting=queue.wait(60000);
  await vi.advanceTimersByTimeAsync(60000);
  await waiting;
  expect(vi.getTimerCount()).toBe(0);
});
