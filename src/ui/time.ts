const zone = 'Asia/Karachi'; // Pakistan time, also Islamabad
export const clock = (d: Date | string) => new Date(d).toLocaleTimeString('en-US', { timeZone: zone, hour: 'numeric', minute: '2-digit' }).toLowerCase();
export const dayTime = (d: Date | string) => `${new Date(d).toLocaleDateString('en-GB', { timeZone: zone, day: 'numeric', month: 'short', year: 'numeric' })}, ${clock(d)}`;
export const hourNow = (d: Date) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', hourCycle: 'h23' }).format(d));
