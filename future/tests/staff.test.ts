import { describe, it, expect } from 'vitest';
import { handle, Admin, Member } from '../supabase/functions/staff/logic';
import { canOpen } from '../src/domain/roles';

function fake() {
  const members = new Map<string, Member>([['A|boss', { user_id: 'boss', role: 'owner', blocked: false }], ['A|op', { user_id: 'op', role: 'operator', blocked: false }]]);
  const deleted: string[] = []; let broken = false;
  const admin: Admin = {
    member: async (b, u) => members.get(`${b}|${u}`) ?? null, list: async b => [...members].filter(([k]) => k.startsWith(b)).map(([, v]) => v),
    createUser: async () => 'new', deleteUser: async id => void deleted.push(id),
    addMember: async (b, u, role) => { if (broken) throw new Error('x'); members.set(`${b}|${u}`, { user_id: u, role, blocked: false }); },
    setBlocked: async (b, u, blocked) => void (members.get(`${b}|${u}`)!.blocked = blocked),
  };
  return { admin, members, deleted, brake: () => { broken = true; } };
}
const add = { action: 'add', business: 'A', email: 's@example.com', password: 'sample-password', role: 'operator' };

describe('staff', () => {
  it('lets only the owner of that mill manage staff', async () => {
    const f = fake();
    expect([(await handle(f.admin, null, add)).status, (await handle(f.admin, 'op', add)).status, (await handle(f.admin, 'boss', { ...add, business: 'B' })).status]).toEqual([401, 403, 403]);
    expect((await handle(f.admin, 'boss', { ...add, role: 'owner' })).status).toBe(400);
    expect((await handle(f.admin, 'boss', add)).status).toBe(200);
    await handle(f.admin, 'boss', { action: 'block', business: 'A', user: 'op', blocked: true });
    expect(f.members.get('A|op')!.blocked).toBe(true);
    expect((await handle(f.admin, 'boss', { action: 'block', business: 'A', user: 'boss', blocked: true })).status).toBe(400);
  });
  it('removes the new login if it cannot be linked to the mill', async () => {
    const f = fake(); f.brake();
    await expect(handle(f.admin, 'boss', add)).rejects.toThrow();
    expect(f.deleted).toEqual(['new']);
  });
  it('hides pages by role', () => expect([canOpen(null, 'rates'), canOpen('owner', 'rates'), canOpen('operator', 'rates'), canOpen('viewer', 'work'), canOpen('operator', 'work')]).toEqual([true, true, false, false, true]));
});
