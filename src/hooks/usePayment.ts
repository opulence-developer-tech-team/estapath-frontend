"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useHttp } from "@/hooks/useHttp";
import { paymentApi } from "@/constants/payment";
import { PaymentDetailData } from "@/types/payment";
import { HttpMethod } from "@/utils/enum";

// The payment named in the address (/payments/[id]/…) with its history;
// set() takes the copy a decision returns.
export const usePayment = () => {
  const { id } = useParams<{ id: string }>();
  const { sendHttpRequest, error } = useHttp();
  const [data, setData] = useState<PaymentDetailData | null>(null);

  const refresh = useCallback(
    () =>
      sendHttpRequest({
        requestConfig: { url: paymentApi(id), method: HttpMethod.Get },
        successRes: (res) => setData(res.data.data as PaymentDetailData),
      }),
    [sendHttpRequest, id]
  );

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { id, data, setData, refresh, error };
};
