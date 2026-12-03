import Axios, { AxiosError, isAxiosError } from "axios";
import appConfig from "@/lib/config";
import { NO_REFRESH_PATHS, REFRESH_PATHS } from "@/constants/auth";
import { PLATFORM_API_PREFIX } from "@/constants/platform";
import { RetriableRequestConfig } from "@/types/http";

// The API is on its own origin (api. in production, :4000 locally); its
// session cookies are httpOnly, so every request sends credentials.
const axios = Axios.create({
  baseURL: appConfig.apiUrl,
  withCredentials: true,
  timeout: 15000,
  headers: { Accept: "application/json" },
});

const CONFLICT = 409;
const UNAUTHORIZED = 401;

// One refresh at a time per session kind: requests that fail together wait
// for the same refresh instead of each rotating the token.
const inFlight = new Map<string, Promise<boolean>>();

const refreshSession = (path: string): Promise<boolean> => {
  const existing = inFlight.get(path);
  if (existing) return existing;

  const refresh = axios
    .post(path, undefined, { retried: true } as RetriableRequestConfig)
    .then(() => true)
    // 409: another tab refreshed a moment ago; the browser already has the
    // new cookies, so the original request can simply be retried.
    .catch((error: unknown) => isAxiosError(error) && error.response?.status === CONFLICT)
    .finally(() => inFlight.delete(path));

  inFlight.set(path, refresh);
  return refresh;
};

const refreshPathFor = (url: string) =>
  url.startsWith(PLATFORM_API_PREFIX) ? REFRESH_PATHS.PLATFORM_ADMIN : REFRESH_PATHS.USER;

// The access cookie lasts 15 minutes. On a 401, refresh once and retry the
// request; if the refresh fails, the 401 reaches useHttp, which signs out.
axios.interceptors.response.use(undefined, async (error: AxiosError) => {
  const config = error.config as RetriableRequestConfig | undefined;
  const url = config?.url ?? "";
  const refreshable =
    error.response?.status === UNAUTHORIZED &&
    config &&
    !config.retried &&
    !NO_REFRESH_PATHS.some((path) => url.startsWith(path));

  if (!refreshable) throw error;

  config.retried = true;
  if (!(await refreshSession(refreshPathFor(url)))) throw error;
  return axios.request(config);
});

export default axios;
