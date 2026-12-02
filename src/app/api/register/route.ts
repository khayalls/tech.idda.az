import { validateContact } from "@/lib/apply";
import { applicantTypeFor, cleanAnswers, isResultId } from "@/lib/residency";

/**
 * POST /api/register — call-back request from the residency path finder.
 *
 * Body: { path, answers, fullName?, phone, locale }. `path` is the result the questionnaire led to
 * (e.g. "none.C"); `answers` are the question/choice pairs that led there. A name is required on
 * paths without a VÖEN (has.* paths only leave a phone number). The payload is forwarded to
 * APPLY_FORWARD_URL with `applicantType` derived from the path, as the old form sent it. Without a
 * forward URL the request is accepted in development only; production answers 503.
 */
export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ success: false, error: "invalid_json" }, { status: 400 });
  }

  const str = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 200) : "");
  if (!isResultId(body.path)) return Response.json({ success: false, error: "invalid_path" }, { status: 422 });
  const path = body.path;
  const needsName = path.startsWith("none.");
  const fullName = str(body.fullName);
  const phone = str(body.phone);

  const errors = validateContact({ fullName, phone }, needsName);
  if (Object.keys(errors).length) return Response.json({ success: false, errors }, { status: 422 });

  const payload = {
    path,
    applicantType: applicantTypeFor(path),
    hasVoen: !needsName,
    answers: cleanAnswers(body.answers),
    fullName,
    phone,
    locale: body.locale === "az" ? "az" : "en",
  };

  const target = process.env.APPLY_FORWARD_URL;
  if (!target) {
    if (process.env.NODE_ENV !== "production") return Response.json({ success: true, dev: true });
    return Response.json({ success: false, error: "not_configured" }, { status: 503 });
  }

  try {
    const res = await fetch(target, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return Response.json({ success: false, error: "upstream" }, { status: 502 });
    return Response.json({ success: true });
  } catch {
    return Response.json({ success: false, error: "upstream" }, { status: 502 });
  }
}
