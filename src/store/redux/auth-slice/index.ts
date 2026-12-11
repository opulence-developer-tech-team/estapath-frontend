import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { AuthState } from "@/types/store";
import { PublicOrganization, PublicUser, SignedInAccount } from "@/types/user";
import { OrganizationMarket } from "@/types/estate";

const initialState: AuthState = {
  user: null,
  organization: null,
  signedOut: false,
  market: null,
};

// The signed-in user and their organisation, loaded from GET /auth/me.
const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setAccount(state, action: PayloadAction<SignedInAccount>) {
      // Another organisation (signed in as someone else): its own market.
      if (state.organization?.id !== action.payload.organization.id) state.market = null;
      state.user = action.payload.user;
      state.organization = action.payload.organization;
      state.signedOut = false;
    },
    setUser(state, action: PayloadAction<PublicUser>) {
      state.user = action.payload;
    },
    setOrganization(state, action: PayloadAction<PublicOrganization>) {
      // A new currency or country: read the market again.
      if (state.organization?.currency !== action.payload.currency || state.organization?.country !== action.payload.country) state.market = null;
      state.organization = action.payload;
    },
    setMarket(state, action: PayloadAction<OrganizationMarket>) {
      state.market = action.payload;
    },
    // After signing out (here or everywhere).
    clear() {
      return { ...initialState, signedOut: true };
    },
  },
});

export const authActions = authSlice.actions;
export default authSlice;
