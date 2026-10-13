import { randomBytes } from "node:crypto";

/** 32 random bytes, base64url: 43 characters, unguessable. This is the only thing protecting a reply link. */
export const newToken = () => randomBytes(32).toString("base64url");
