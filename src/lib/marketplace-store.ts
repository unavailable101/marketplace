import "server-only";

import * as local from "./local-marketplace-store";
import * as supabase from "./supabase-marketplace-store";

function selectStore() {
  switch (process.env.MARKETPLACE_BACKEND ?? "local") {
    case "local":
      return local;
    case "supabase":
      return supabase;
    default:
      throw new Error("MARKETPLACE_BACKEND must be local or supabase.");
  }
}

export const { browseListings, getListing, createListing, getPhoto, saveMessage } =
  selectStore();
