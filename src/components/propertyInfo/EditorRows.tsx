import Button from "@/components/shared/Button";
import { propertyInfoContent } from "@/resources/propertyInfo";
import { EditorRowsProps } from "@/types/propertyInfo";
import { ButtonVariant } from "@/utils/enum";

// One repeatable section of the editor: its rows, each in a labelled group
// with Remove, then Add (until the section's limit).
export default function EditorRows({ title, hint, count, max, addLabel, rowLabel, onAdd, onRemove, children }: EditorRowsProps) {
  return (
    <fieldset className="flex flex-col gap-3 border-t border-ce7ece9 pt-5 first:border-t-0 first:pt-0">
      <legend className="text-c16 font-inter-700 text-c13201b">{title}</legend>
      {hint && <p className="-mt-1 text-c14 text-c55625c">{hint}</p>}
      {Array.from({ length: count }, (_, index) => (
        <div key={index} role="group" aria-label={rowLabel(index + 1)} className="flex flex-col gap-4 rounded-c12 border border-cd5ddd9 bg-cf4f6f5 p-3 sm:p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-c14 font-inter-600 text-c33413b">{rowLabel(index + 1)}</p>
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
