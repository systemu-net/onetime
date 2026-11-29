// A caption with its #tags and @mentions picked out (richText.tsx).
import RichText from "./richText";

export default function Caption({ text }: { text: string }) {
  return (
    <p className="tlp-viewer-caption">
      <RichText text={text} />
    </p>
  );
}
