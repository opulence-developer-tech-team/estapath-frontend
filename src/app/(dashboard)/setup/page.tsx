import type { Metadata } from "next";
import { Suspense } from "react";
import OwnerOnly from "@/components/dashboard/OwnerOnly";
import SetupPanel from "@/components/setup/SetupPanel";
import { ESTATE_API } from "@/constants/estate";
import { SETUP_API } from "@/constants/setup";
import { readOnServer } from "@/lib/serverApi";
import { SetupScreenData } from "@/types/setup";

export const metadata: Metadata = { title: "Set up your company" };

// Doc 10 §8 design C: what is missing is read on the web server and streamed
// in with the page; if the server can't, the browser does.
export default function Page() {
  return (
    <OwnerOnly>
      <Suspense fallback={<SetupPanel pending />}>
        <ServerSetup />
      </Suspense>
    </OwnerOnly>
  );
}

async function ServerSetup() {
  const initial = await readOnServer<SetupScreenData>("setup", [SETUP_API, ESTATE_API.MARKET]);
  return <SetupPanel key={initial?.token} initial={initial} />;
}
