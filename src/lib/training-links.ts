import { z } from "zod";

const documentLink = z.string().trim().max(2000).refine(value => {
  if (!value) return true;
  try { const url = new URL(value); return ["https:", "http:"].includes(url.protocol); } catch { return false; }
}, "Enter a complete http or https link.");
export const trainingLinksSchema = z.object({ script: documentLink, objections: documentLink });