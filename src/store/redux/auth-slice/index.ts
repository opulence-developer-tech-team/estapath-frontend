import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { AuthState } from "@/types/store";
import { PublicOrganization, PublicUser, SignedInAccount } from "@/types/user";

const initialState: AuthState = {
  user: null,
  organization: null,
};

// The signed-in user and their organisation, loaded from GET /auth/me.
const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setAccount(state, action: PayloadAction<SignedInAccount>) {
      state.user = action.payload.user;
      state.organization = action.payload.organization;
    },
    setUser(state, action: PayloadAction<PublicUser>) {
      state.user = action.payload;
    },
    setOrganization(state, action: PayloadAction<PublicOrganization>) {
      state.organization = action.payload;
    },
    clear() {
      return initialState;
    },
  },
});

export const authActions = authSlice.actions;
export default authSlice;
