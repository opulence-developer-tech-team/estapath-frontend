import { useCallback } from "react";
import { useHttp } from "@/hooks/useHttp";
import { estateAiApi } from "@/constants/estate";
import { AiImpact, AiImpactChangeInput } from "@/types/ai";
import { HttpMethod } from "@/utils/enum";

// Asks the API what a change would leave Estapath AI without, before the
// change is made (spec §15 item 13: warn before a change that would make an
// estate incomplete). Null when the check itself fails: the change goes on,
// and the API still checks the AI at every action.
export const useAiImpact = () => {
  const { sendHttpRequest, isLoading } = useHttp();

  const impactOf = useCallback(
    async (estateId: string, { change, targetId }: AiImpactChangeInput) => {
      let impact: AiImpact | null = null;
      await sendHttpRequest({
        requestConfig: { url: `${estateAiApi(estateId)}/impact`, method: HttpMethod.Get, params: { change, ...(targetId && { targetId }) } },
        successRes: (res) => {
          impact = res.data.data.impact as AiImpact;
        },
        errorRes: () => false,
      });
      return impact as AiImpact | null;
    },
    [sendHttpRequest]
  );

  return { impactOf, isChecking: isLoading };
};
