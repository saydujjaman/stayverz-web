import "server-only";

import { hostServices } from "@/services";
import type { IdDocument, PhotoRoom } from "@/types/onboarding";

/** POST /host/listings/draft/:id/photos (multipart `photos`) */
export function uploadListingPhotos(draftId: string, files: File[]): Promise<PhotoRoom[]> {
  return hostServices().onboarding.addPhotos(draftId, files);
}

/** PUT /host/listings/draft/:id/documents/:documentId (multipart `file`) */
export function uploadIdDocument(draftId: string, documentId: string, file: File): Promise<IdDocument> {
  return hostServices().onboarding.uploadDocument(draftId, documentId, file);
}

/** POST /host/listings/draft/:id/rate-card (multipart `file`) */
export function uploadRateCard(draftId: string, file: File): Promise<string> {
  return hostServices().onboarding.uploadRateCard(draftId, file);
}
