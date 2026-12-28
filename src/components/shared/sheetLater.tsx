import { ComponentType } from "react";
import CouldNotOpen from "@/components/shared/CouldNotOpen";
import LoadingState from "@/components/shared/LoadingState";
import Sheet from "@/components/shared/Sheet";
import { useOpenedLater } from "@/hooks/useOpenedLater";
import { laterPart } from "@/lib/laterPart";
import { sharedContent } from "@/resources/shared";
import { LoadingShape } from "@/utils/enum";

/** openedLater, for a sheet. `ahead` brings its scripts before it is opened, for a page used where there is no network. */
export const sheetLater = <P extends { onClose: () => void }>(bring: () => Promise<{ default: ComponentType<P> }>, isOpen: (props: P) => boolean) => {
  const part = laterPart(bring);
  const SheetLater = (props: P) => {
    const { Part, failed, isRetrying, retry } = useOpenedLater(part);
    if (Part) return <Part {...props} />;
    // Open through the retry too: closing it would say that they closed it.
    return (
      <Sheet title={sharedContent.couldNotOpen} open={(failed || isRetrying) && isOpen(props)} onClose={props.onClose}>
        {failed ? <CouldNotOpen onRetry={retry} /> : <LoadingState message={sharedContent.loading} shape={LoadingShape.Form} />}
      </Sheet>
    );
  };
  return Object.assign(SheetLater, { ahead: () => void part.load().catch(() => undefined) });
};
