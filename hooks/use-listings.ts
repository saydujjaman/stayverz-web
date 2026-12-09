"use client";

import { addPhotosAction, goLiveAction, saveDraftAction, submitListingAction } from "@/features/onboarding/actions";
import { useAction } from "./use-action";

/** Listing draft mutations (Add a place): save, upload photos, send for review and publish. */
export function useListings() {
  const save = useAction(saveDraftAction);
  const upload = useAction(addPhotosAction);
  const submit = useAction(submitListingAction);
  const publish = useAction(goLiveAction);
  return {
    saveDraft: save.run,
    uploadPhotos: upload.run,
    submitListing: submit.run,
    publishListing: publish.run,
    pending: save.pending || upload.pending || submit.pending || publish.pending,
    error: save.error ?? upload.error ?? submit.error ?? publish.error,
  };
}
