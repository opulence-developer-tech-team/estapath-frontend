import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { PlatformState } from "@/types/store";
import { PublicPlatformAdmin } from "@/types/user";

const initialState: PlatformState = {
  admin: null,
};

// The signed-in platform admin, loaded from GET /platform-admin/auth/me.
const platformSlice = createSlice({
  name: "platform",
  initialState,
  reducers: {
    setAdmin(state, action: PayloadAction<PublicPlatformAdmin>) {
      state.admin = action.payload;
    },
    clear() {
      return initialState;
    },
  },
});

export const platformActions = platformSlice.actions;
export default platformSlice;
