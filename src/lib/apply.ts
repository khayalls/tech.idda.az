/**
 * Call-back request at the end of the residency path finder — shared by the client and the
 * /api/register handler. Paths without a VÖEN ask for name and phone; paths with a VÖEN apply on
 * mygov biznes and may leave just a phone number for a consultant to call.
 */

export type ContactField = "fullName" | "phone";
export type ContactError = "name" | "phone";
export type ContactErrors = Partial<Record<ContactField, ContactError>>;

/** Mobile number: 9 digits locally (50 123 45 67), up to 15 with a country code. */
export function isPhone(raw: string) {
  const v = raw.trim();
  if (!/^[+\d][\d\s()-]*$/.test(v)) return false;
  const digits = v.replace(/\D/g, "").length;
  return digits >= 9 && digits <= 15;
}

export function validateContact(values: { fullName?: string; phone: string }, needsName: boolean): ContactErrors {
  const errors: ContactErrors = {};
  if (needsName && (values.fullName ?? "").trim().length < 2) errors.fullName = "name";
  if (!isPhone(values.phone)) errors.phone = "phone";
  return errors;
}
