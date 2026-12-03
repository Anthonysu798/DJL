// FILE: businessProfile.ts
// Purpose: The owner's business profile as bots read it: the filled-in fields with plain labels,
//          for the "## Your owner's business" section of a bot's instructions and its group brief.
// Layer: Server bots

import { BUSINESS_PROFILE_FIELDS, type BusinessProfile } from "@djl/contracts";

const LABELS: Record<(typeof BUSINESS_PROFILE_FIELDS)[number], string> = {
  site: "Website",
  business: "What the business does",
  products: "Products and prices",
  customers: "Customers",
  competitors: "Competitors",
  tone: "Tone of voice",
  notes: "Anything else",
};

/** The fields the owner filled in, in form order; empty when there is no profile. */
export function businessProfileEntries(
  profile: BusinessProfile | null | undefined,
): Array<{ readonly label: string; readonly value: string }> {
  if (!profile) return [];
  return BUSINESS_PROFILE_FIELDS.flatMap((field) => {
    const value = profile[field]?.trim() ?? "";
    return value ? [{ label: LABELS[field], value }] : [];
  });
}
