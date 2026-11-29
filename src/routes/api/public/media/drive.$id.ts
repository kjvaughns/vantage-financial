import { createFileRoute } from "@tanstack/react-router";

/**
 * Same-origin byte-range proxy for large Google Drive videos used in Academy
 * content. Drive serves big files with Cross-Origin-Resource-Policy: same-site,
 * which stops browsers from playing them directly in the Vantage player.
 * Only Drive files referenced by Academy, training or Call Coach content are proxied.
 */
export const Route = createFileRoute("/api/public/media/drive/$id")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const id = params.id;
        if (!/^[\w-]{10,100}$/.test(id)) return new Response("Not found", { status: 404 });
        const { verifyDrivePreview, drivePlaybackType, boundedDriveRange } = await import("@/lib/drive-stream.server");
        const preview = new URL(request.url).searchParams.get("preview");
        const secret = process.env["LOVABLE_API_KEY"];
        const previewAllowed = !!(preview && secret && await verifyDrivePreview(id, preview, secret));
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const pattern = `%${id}%`;
        // Every place the Vantage player shows a Drive video.
        const sources: Array<[string, string]> = [
          ["course_lessons", "video_url"], ["recordings", "video_url"], ["training_days", "video_url"],
          ["training_submissions", "link_url"], ["call_reviews", "media_url"],
          ["coach_reference_calls", "media_url"], ["library_resources", "url"],
        ];
        const hits = await Promise.all(sources.map(([t, c]) =>
          (supabaseAdmin as any).from(t).select("id").ilike(c, pattern).limit(1)));
        if (!previewAllowed && !hits.some((h: any) => h.data?.length)) return new Response("Not found", { status: 404 });

        // Fetch manageable chunks, not the remainder of a multi-gigabyte file.
        const range = boundedDriveRange(request.headers.get("range"));
        if (!range) return new Response("Invalid range", { status: 416 });
        const headers = { Range: range };
        const up = await fetch(`https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`, { headers });
        const type = up.headers.get("content-type") ?? "";
        if (!up.ok || type.includes("html")) return new Response("Unavailable", { status: 502 });
        const out = new Headers({ "Content-Type": drivePlaybackType(type, up.headers.get("content-disposition") ?? ""), "Accept-Ranges": "bytes", "Cache-Control": previewAllowed ? "private, no-store" : "private, max-age=3600" });
        for (const h of ["content-length", "content-range"]) { const v = up.headers.get(h); if (v) out.set(h, v); }
        return new Response(up.body, { status: up.status, headers: out });
      },
    },
  },
});
