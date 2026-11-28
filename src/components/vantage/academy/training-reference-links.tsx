import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ExternalLink, Link2 } from "lucide-react";
import { Button, Field, Input, Modal, btnClass, notify } from "@/components/portal/ui";
import { getTrainingLinks, saveTrainingLinks } from "@/lib/training-links.functions";

export function TrainingReferenceLinks({ canEdit }: { canEdit: boolean }) {
  const read = useServerFn(getTrainingLinks);
  const save = useServerFn(saveTrainingLinks);
  const cache = useQueryClient();
  const query = useQuery({ queryKey: ["training-reference-links"], queryFn: () => read() });
  const [draft, setDraft] = useState<{ script: string; objections: string } | null>(null);
  const mutation = useMutation({
    mutationFn: (links: { script: string; objections: string }) => save({ data: links }),
    onSuccess: links => { cache.setQueryData(["training-reference-links"], links); setDraft(null); notify.success("Training links saved"); },
    onError: (error: Error) => notify.error(error.message),
  });
  return <section className="border-b border-border pb-4">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
      <h3 className="text-sm font-semibold">Script & objection sheet</h3>
      {canEdit && <Button size="sm" onClick={() => setDraft(query.data ?? { script: "", objections: "" })} disabled={query.isLoading || !!query.error}><Link2 size={14} /> {query.data?.script || query.data?.objections ? "Edit links" : "Attach links"}</Button>}
    </div>
    {query.error ? <div className="flex items-center gap-3 text-sm text-destructive">Couldn't load training links.<Button size="sm" onClick={() => query.refetch()}>Retry</Button></div> : query.isLoading ? <p className="text-sm text-muted-foreground">Loading links…</p> : <div className="flex flex-wrap gap-2">
      {query.data?.script && <a href={query.data.script} target="_blank" rel="noopener noreferrer" className={btnClass("secondary", "sm")}><ExternalLink size={14} /> Sales script</a>}
      {query.data?.objections && <a href={query.data.objections} target="_blank" rel="noopener noreferrer" className={btnClass("secondary", "sm")}><ExternalLink size={14} /> Objection sheet</a>}
      {!query.data?.script && !query.data?.objections && <p className="text-sm text-muted-foreground">No training links attached yet.</p>}
    </div>}
    {draft && <Modal title="Training links" onClose={() => { if (!mutation.isPending) setDraft(null); }}>
      <form className="space-y-4" onSubmit={event => { event.preventDefault(); mutation.mutate(draft); }}>
        <Field label="Sales script link"><Input type="url" value={draft.script} onChange={event => setDraft({ ...draft, script: event.target.value })} placeholder="https://" /></Field>
        <Field label="Objection sheet link"><Input type="url" value={draft.objections} onChange={event => setDraft({ ...draft, objections: event.target.value })} placeholder="https://" /></Field>
        <div className="flex justify-end gap-2"><Button type="button" disabled={mutation.isPending} onClick={() => setDraft(null)}>Cancel</Button><Button type="submit" variant="primary" loading={mutation.isPending}>Save links</Button></div>
      </form>
    </Modal>}
  </section>;
}