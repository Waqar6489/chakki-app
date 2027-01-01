export const ROLES = ['manager', 'operator', 'accountant', 'viewer'];
export type Member = { user_id: string; role: string; blocked: boolean; email?: string };
export type Admin = {
  member(business: string, user: string): Promise<Member | null>;
  list(business: string): Promise<Member[]>;
  createUser(email: string, password: string): Promise<string>;
  deleteUser(id: string): Promise<void>;
  addMember(business: string, user: string, role: string): Promise<void>;
  setBlocked(business: string, user: string, blocked: boolean): Promise<void>;
};
type Body = { action?: string; business?: string; email?: string; password?: string; role?: string; user?: string; blocked?: boolean };

/** Every request is checked here: only the owner of that mill, and never against an owner account. */
export async function handle(admin: Admin, caller: string | null, b: Body): Promise<{ status: number; body: unknown }> {
  const no = (status: number, error: string) => ({ status, body: { error } });
  if (!caller) return no(401, 'Sign in first');
  if (!b.business) return no(400, 'Missing mill');
  const me = await admin.member(b.business, caller);
  if (!me || me.role !== 'owner' || me.blocked) return no(403, 'Only the owner can manage staff');
  if (b.action === 'list') return { status: 200, body: { staff: await admin.list(b.business) } };
  if (b.action === 'add') {
    const email = b.email?.trim().toLowerCase() ?? '';
    if (!/^\S+@\S+\.\S+$/.test(email) || (b.password?.length ?? 0) < 8 || !ROLES.includes(b.role ?? '')) return no(400, 'Check the email, password (8 or more) and role');
    const id = await admin.createUser(email, b.password!);
    try { await admin.addMember(b.business, id, b.role!); } catch (e) { await admin.deleteUser(id); throw e; }
    return { status: 200, body: { ok: true } };
  }
  if (b.action === 'block') {
    const target = b.user ? await admin.member(b.business, b.user) : null;
    if (!target || target.role === 'owner') return no(400, 'This person cannot be changed');
    await admin.setBlocked(b.business, b.user!, !!b.blocked);
    return { status: 200, body: { ok: true } };
  }
  return no(400, 'Unknown action');
}
