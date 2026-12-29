import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/health/route";

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("SUPABASE_SECRET_KEY", "test-key");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("health route", () => {
  it("reads one row and returns no workflow data", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify([{ id: "private-workflow" }])));

    const response = await GET();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ status: "ok" });
    expect(fetchMock.mock.calls[0]?.[0]).toBe("https://example.supabase.co/rest/v1/workflows?select=id&limit=1");
  });

  it("reports an unavailable database without leaking the reason", async () => {
    fetchMock.mockResolvedValue(new Response("secret detail", { status: 500 }));

    const response = await GET();

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({ status: "unavailable" });
  });

  it("reports unavailable when the database is not configured", async () => {
    vi.stubEnv("SUPABASE_URL", "");

    expect((await GET()).status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
