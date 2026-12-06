"use client";

import EstateForm from "@/components/estates/EstateForm";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import { useEstate } from "@/hooks/useEstate";
import { estatesContent } from "@/resources/estates";
import { LoadingShape } from "@/utils/enum";

// /estates/[id]/edit: the form, filled in once the estate has loaded.
export default function EstateEdit() {
  const { estate, error } = useEstate();
  if (!estate) return error ? <FormError message={error} /> : <LoadingState message={estatesContent.loading} shape={LoadingShape.Form} />;
  return <EstateForm estate={estate} />;
}
