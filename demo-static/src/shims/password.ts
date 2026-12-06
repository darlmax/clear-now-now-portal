// Demo only: passwords live in this browser's storage, so a plain marker is enough.
export const hashPassword = (pw: string) => `demo:${pw}`;
export const checkPassword = (pw: string, stored: string) => stored === `demo:${pw}`;
