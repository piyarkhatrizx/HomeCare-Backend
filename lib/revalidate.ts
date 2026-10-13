import { revalidatePath } from "next/cache";

/** Refresh pages after a write. A no-op outside a request (tests, scripts); the write already landed. */
export function refresh(...paths: string[]) {
  for (const path of paths) {
    try {
      revalidatePath(path);
    } catch {
      // No request scope.
    }
  }
}
