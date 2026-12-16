import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiFetch, patchJson, postJson } from "@/lib/client";

function jsonResponse(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
    ...init,
  });
}

/** A `fetch` stub whose call arguments stay typed for assertions. */
function stubFetch(
  handler: (url: string, options?: RequestInit) => Promise<Response>,
) {
  const fetchMock = vi.fn(handler);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("apiFetch", () => {
  it("returns the parsed JSON body", async () => {
    stubFetch(async () => jsonResponse({ ok: true }));

    await expect(apiFetch<{ ok: boolean }>("/api/thing")).resolves.toEqual({
      ok: true,
    });
  });

  it("sends same-origin credentials", async () => {
    const fetchMock = stubFetch(async () => jsonResponse({}));

    await apiFetch("/api/thing");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/thing");
    expect(options?.credentials).toBe("same-origin");
  });

  it("throws an ApiError with the server message and code", async () => {
    stubFetch(async () =>
      jsonResponse(
        { error: { message: "Resource not found.", code: "NOT_FOUND" } },
        { status: 404 },
      ),
    );

    const error = (await apiFetch("/api/resources/missing").catch((e) => e)) as ApiError;

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(404);
    expect(error.code).toBe("NOT_FOUND");
    expect(error.message).toBe("Resource not found.");
    expect(error.data).toEqual({
      error: { message: "Resource not found.", code: "NOT_FOUND" },
    });
  });

  it("falls back to a generic message for non-JSON errors", async () => {
    stubFetch(async () => new Response("gateway down", { status: 502 }));

    const error = (await apiFetch("/api/thing").catch((e) => e)) as ApiError;

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(502);
    expect(error.message).toBe("Request failed (502)");
  });
});

describe("postJson", () => {
  it("posts a JSON body", async () => {
    const fetchMock = stubFetch(async () => jsonResponse({ saved: true }));

    await postJson("/api/rate", { value: 5 });

    const [, options] = fetchMock.mock.calls[0];
    expect(options?.method).toBe("POST");
    expect((options?.headers as Record<string, string>)["Content-Type"]).toBe(
      "application/json",
    );
    expect(options?.body).toBe(JSON.stringify({ value: 5 }));
  });
});

describe("patchJson", () => {
  it("patches a JSON body", async () => {
    const fetchMock = stubFetch(async () =>
      jsonResponse({ status: "APPROVED" }),
    );

    await patchJson("/api/admin/resources", { id: "abc", status: "APPROVED" });

    const [, options] = fetchMock.mock.calls[0];
    expect(options?.method).toBe("PATCH");
    expect(options?.body).toBe(
      JSON.stringify({ id: "abc", status: "APPROVED" }),
    );
  });
});
