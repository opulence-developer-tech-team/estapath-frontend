import { AppEnvironment } from "@/utils/enum";

// Every setting the web app reads; nothing else touches process.env.
// NEXT_PUBLIC_ values are inlined into the bundle at build time.
const appConfig = {
  apiUrl: process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000",
  isProduction: process.env.NODE_ENV === AppEnvironment.Production,
};

export default appConfig;
