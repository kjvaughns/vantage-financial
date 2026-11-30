/** Uses stored release decisions, never a caller-supplied flag. */
export async function hasDialerRelease(db: any, userId: string): Promise<boolean> {
  const { data, error } = await db.rpc("dialer_release_ok", { _uid: userId });
  if (error) throw new Error(error.message);
  return data === true;
}

export async function requireDialerRelease(db: any, userId: string): Promise<void> {
  if (!(await hasDialerRelease(db, userId))) {
    throw new Error("Dialer Support unlocks after your trainer grants full or conditional release.");
  }
}