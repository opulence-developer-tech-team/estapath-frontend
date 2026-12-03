import { combineReducers, configureStore } from "@reduxjs/toolkit";
import appConfig from "@/lib/config";
import authSlice from "./auth-slice";
import platformSlice from "./platform-slice";

// Nothing is persisted: every slice is loaded fresh from the API.
const rootReducer = combineReducers({
  auth: authSlice.reducer,
  platform: platformSlice.reducer,
});

// A new store per browser tab (see ClientProvider), not one per module: on
// the server a module-level store would be shared by every request, so one
// user's state could render into another's page.
export const makeStore = () =>
  configureStore({
    reducer: rootReducer,
    devTools: !appConfig.isProduction,
  });

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
