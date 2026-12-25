import { z } from "zod";

/** Public applications always send the actual checkbox choice; false is valid. */
export const communicationConsentSchema = z.boolean();
