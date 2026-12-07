import Button from "@/components/shared/Button";
import { propertyInfoContent } from "@/resources/propertyInfo";
import { EditorRowsProps } from "@/types/propertyInfo";
import { ButtonVariant } from "@/utils/enum";

// One repeatable section of the editor: its rows, each in a labelled group
// with Remove, then Add (until the section's limit).
export default function EditorRows({ id, title, hint, count, max, addLabel, rowLabel, onAdd, onRemove, children }: EditorRowsProps) {
  return (
    <fieldset id={id} className="flex scroll-mt-24 flex-col gap-3 border-t border-cf1f5f9 pt-5 first:border-t-0 first:pt-0">
      <legend className="text-c16 font-inter-700 text-c0f172a">{title}</legend>
      {hint && <p className="-mt-1 text-c14 text-c5b6b80">{hint}</p>}
      {Array.from({ length: count }, (_, index) => (
        <div key={index} role="group" aria-label={rowLabel(index + 1)} className="flex flex-col gap-4 rounded-c12 border border-ce2e8f0 bg-cf8fafc p-3 sm:p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-c14 font-inter-600 text-c334155">{rowLabel(index + 1)}</p>
            <button
              type="button"
              onClick={() => onRemove(index)}
              className="inline-flex min-h-11 items-center px-2 text-c14 font-inter-600 text-cb42318 underline underline-offset-4"
            >
              {propertyInfoContent.remove}
            </button>
          </div>
          {children(index)}
        </div>
      ))}
      {count < max && (
        <Button variant={ButtonVariant.Secondary} className="self-start" onClick={onAdd}>
          {addLabel}
        </Button>
      )}
    </fieldset>
  );
}
