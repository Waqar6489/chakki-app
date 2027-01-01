// Staff accounts and roles are postponed (see future/). Version 1 has one owner on one phone, so everything is allowed.
export const canOpen = (_role?: unknown, _page?: string) => true;
export const canCorrect = (_role?: unknown, _what?: string) => true;
export const currentRole = () => null;
export const checkInDue = (_role?: unknown, _last?: unknown) => false;
export const lastCheck = () => null;
