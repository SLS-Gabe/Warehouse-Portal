"use server";

import { revalidatePath } from "next/cache";
import * as qa from "@/lib/warehouseQa";
import { requireUser } from "@/lib/supabase/auth";

export type ActionResult = { ok: true } | { ok: false; error: string };

// Every action authenticates FIRST (fails closed), then uses the verified
// user's name as X-Acting-As so the coordinator sees who acted. Never trust
// middleware alone to gate a mutation.
function fail(err: unknown): ActionResult {
  const message = err instanceof Error ? err.message : "Something went wrong.";
  return { ok: false, error: message };
}

export async function startQuestion(id: string): Promise<ActionResult> {
  try {
    const user = await requireUser();
    await qa.setStatus(id, "in_progress", user.name ?? user.email);
    revalidatePath(`/questions/${id}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function putBackQuestion(id: string): Promise<ActionResult> {
  try {
    const user = await requireUser();
    await qa.setStatus(id, "incoming", user.name ?? user.email);
    revalidatePath(`/questions/${id}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function answerQuestion(
  id: string,
  body: string,
  markDone: boolean,
  photos: string[],
): Promise<ActionResult> {
  try {
    const user = await requireUser();
    await qa.postMessage(
      id,
      { body, markDone, photos: photos.length ? photos : undefined },
      user.name ?? user.email,
    );
    revalidatePath(`/questions/${id}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function toggleMissing(
  id: string,
  itemId: string,
  missing: boolean,
  note?: string,
): Promise<ActionResult> {
  try {
    const user = await requireUser();
    await qa.setMissing(id, { itemId, missing, note }, user.name ?? user.email);
    revalidatePath(`/questions/${id}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function recordPacked(id: string, payload: qa.PackedPayload): Promise<ActionResult> {
  try {
    const user = await requireUser();
    await qa.setPacked(id, payload, user.name ?? user.email);
    revalidatePath(`/questions/${id}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function requestPhotoUpload(): Promise<
  { ok: true; path: string; signedUrl: string } | { ok: false; error: string }
> {
  try {
    const user = await requireUser();
    const { path, signedUrl } = await qa.createPhotoUpload(user.name ?? user.email);
    return { ok: true, path, signedUrl };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Upload setup failed.";
    return { ok: false, error: message };
  }
}
