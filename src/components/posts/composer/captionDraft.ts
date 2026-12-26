type Suggestion = { caption: string; tags: string[] };
export type CaptionDraft = {
  text: string;
  tags?: string[];
  previous?: string;
  pending?: Suggestion;
};

// A paid suggestion should stay available without replacing newer typing.
export function offerCaption(draft: CaptionDraft, requestedText: string, { caption, tags }: Suggestion): CaptionDraft {
  if (draft.text !== requestedText) return { ...draft, pending: { caption, tags } };
  return { text: caption, tags, previous: draft.previous ?? draft.text };
}
