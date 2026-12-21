const path = "__WASM__";
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== path) return env.ASSETS.fetch(request);
    if (!["GET", "HEAD"].includes(request.method))
      return new Response(null, { status: 405 });
    url.pathname += ".bin";
    const packed = await env.ASSETS.fetch(url.href);
    if (
      packed.status !== 200 ||
      packed.headers.get("content-type")?.includes("text/html")
    )
      return new Response(null, {
        status: 503,
        headers: { "Cache-Control": "no-store" },
      });
    return new Response(
      request.method === "HEAD"
        ? null
        : packed.body.pipeThrough(new DecompressionStream("gzip")),
      {
        headers: {
          "Content-Type": "application/wasm",
          "Cache-Control": "public, max-age=31536000, immutable",
          "X-Content-Type-Options": "nosniff",
          "Cross-Origin-Resource-Policy": "same-origin",
          "Content-Security-Policy":
            "default-src 'none'; frame-ancestors 'none'",
          "Referrer-Policy": "no-referrer",
        },
      },
    );
  },
};
