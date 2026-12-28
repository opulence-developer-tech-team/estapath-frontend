import { ComponentType } from "react";
import CouldNotOpen from "@/components/shared/CouldNotOpen";
import LoadingState from "@/components/shared/LoadingState";
import { useOpenedLater } from "@/hooks/useOpenedLater";
import { laterPart } from "@/lib/laterPart";
import { sharedContent } from "@/resources/shared";
import { LoadingShape } from "@/utils/enum";

// next/dynamic gives a script that can't load to the page's error boundary,
// which takes the whole page away. These say so in their own place instead,
// and try again (17 §C3).

/** A form whose scripts come when it is opened, so the page stays light. */
export const openedLater = <P extends object>(bring: () => Promise<{ default: ComponentType<P> }>) => {
  const part = laterPart(bring);
  return function OpenedLater(props: P) {
    const { Part, failed, retry } = useOpenedLater(part);
    if (Part) return <Part {...props} />;
    return failed ? <CouldNotOpen onRetry={retry} /> : <LoadingState message={sharedContent.loading} shape={LoadingShape.Form} />;
  };
};
