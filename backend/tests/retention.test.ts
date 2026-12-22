import { it, expect, vi, beforeEach } from "vitest";
import { randomUUID } from "node:crypto";
import type { Job } from "../../packages/shared";
import { cleanup, expired, visible, retire } from "../src/retention";
const { query, remove, rm } = vi.hoisted(() => ({
  query: vi.fn(),
  remove: vi.fn(),
  rm: vi.fn(),
}));
vi.mock("../src/config", () => ({
  local: false,
  data: "/test",
  log: { warn: vi.fn() },
}));
vi.mock("../src/store", () => ({ pool: { query } }));
vi.mock("../src/cloud", () => ({ enabled: true, remove }));
vi.mock("node:fs/promises", () => ({ rm }));
const id = randomUUID();
const job = { id, owner: randomUUID(), state: "ready", created: 0 } as Job;
beforeEach(() => vi.resetAllMocks());
it("keeps legacy records and hides retired or expired records", () => {
  expect(visible(job)).toBe(true);
  expect(expired({ ...job, expiresAt: 100 }, 99)).toBe(false);
  expect(expired({ ...job, expiresAt: 100 }, 100)).toBe(true);
  expect(visible({ ...job, state: "deleting" })).toBe(false);
});
it("refuses active splits and nonowners", async () => {
  expect(await retire(job, randomUUID())).toBe(false);
  expect(await retire({ ...job, state: "processing" }, job.owner)).toBe(false);
  expect(await retire({ ...job, state: "queued" }, job.owner)).toBe(false);
  expect(query).not.toHaveBeenCalled();
});
it("retains metadata on cloud failure and clears the project after a successful retry", async () => {
  const source = { id: "slicrr/" + id + "/source" },
    clip = { id: "slicrr/" + id + "/export/0" };
  const row = {
    body: {
      ...job,
      state: "deleting",
      cloud: { source, files: { "0.mp4": clip } },
    },
  };
  const sweep = () =>
    query.mockResolvedValueOnce({}).mockResolvedValueOnce({ rows: [row] });
  sweep();
  remove.mockResolvedValueOnce(false);
  await cleanup();
  expect(query).toHaveBeenCalledTimes(2);
  expect(rm).not.toHaveBeenCalled();
  sweep();
  remove.mockResolvedValueOnce(true);
  await cleanup();
  expect(remove).toHaveBeenCalledWith([source, clip]);
  expect(rm).toHaveBeenCalledWith("/test/" + id, {
    recursive: true,
    force: true,
  });
  expect(query).toHaveBeenLastCalledWith(
    expect.stringContaining("DELETE FROM jobs"),
    [id],
  );
});
it("rejects cloud references belonging to another project", async () => {
  query
    .mockResolvedValueOnce({})
    .mockResolvedValueOnce({
      rows: [
        {
          body: {
            ...job,
            state: "deleting",
            cloud: {
              source: { id: "slicrr/" + randomUUID() + "/source" },
              files: {},
            },
          },
        },
      ],
    });
  await cleanup();
  expect(remove).not.toHaveBeenCalled();
  expect(rm).not.toHaveBeenCalled();
});
