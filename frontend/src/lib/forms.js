import { toast } from "sonner";

import { ApiError } from "./api";

/** Put server-side field errors onto the form; toast anything that isn't tied to a field. */
export function applyServerErrors(error, setError, fields) {
  if (!(error instanceof ApiError)) {
    toast.error("Something went wrong. Please try again.");
    return;
  }
  let placed = false;
  if (setError) {
    for (const [key, value] of Object.entries(error.errors)) {
      if (fields && !fields.includes(key)) continue;
      const message = Array.isArray(value) ? String(value[0]) : typeof value === "string" ? value : null;
      if (message && key !== "detail" && key !== "non_field_errors") {
        setError(key, { type: "server", message });
        placed = true;
      }
    }
  }
  if (!placed) toast.error(error.message);
}

/** Read a nested server error such as errors.company.name. */
export function nestedError(error, ...path) {
  if (!(error instanceof ApiError)) return undefined;
  let node = error.errors;
  for (const key of path) {
    if (node && typeof node === "object" && key in node) node = node[key];
    else return undefined;
  }
  return Array.isArray(node) ? String(node[0]) : typeof node === "string" ? node : undefined;
}
