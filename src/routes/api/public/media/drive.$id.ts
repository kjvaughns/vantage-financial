import { createFileRoute } from "@tanstack/react-router";

/**
 * Same-origin byte-range proxy for large Google Drive videos used in Academy
 * content. Drive serves big files with Cross-Origin-Resource-Policy: same-site,
 * which stops browsers from playing them directly in the Vantage player.
 * Only Drive files referenced by published lessons or recordings are proxied.
 */
export const Route = createFileRoute("/api/public/media/drive/$id")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const id = params.id;
        if (!/^[\w-]{10,100}$/.test(id)) return new Response("Not found", { status: 404 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const pattern = `%${id}%`;
        const [l, r] = await Promise.all([
          supabaseAdmin.from("course_lessons").select("id").eq("is_published", true).ilike("video_url", pattern).limit(1),
          supabaseAdmin.from("recordings").select("id").ilike("video_url", pattern).limit(1),
        ]);
        if (!l.data?.length && !r.data?.length) return new Response("Not found", { status: 404 });

        const headers: Record<string, string> = {};
        const range = request.headers.get("range");
        if (range) headers.Range = range;
        const up = await fetch(`https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`, { headers });
        const type = up.headers.get("content-type") ?? "";
        if (!up.ok || type.includes("html")) return new Response("Unavailable", { status: 502 });
        const out = new Headers({ "Content-Type": type || "video/mp4", "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=3600" });
        for (const h of ["content-length", "content-range"]) { const v = up.headers.get(h); if (v) out.set(h, v); }
        return new Response(up.body, { status: up.status, headers: out });
      },
    },
  },
});
