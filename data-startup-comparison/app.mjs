import { readFile } from "node:fs/promises";
import { readJobResult, readJobStatusChecked, requestJobChecked } from "./first-job/client.mjs";

const [, , action, ...extra] = process.argv;
if (extra.length || !["save", "check"].includes(action)) {
  throw new Error("Use node app.mjs save or node app.mjs check");
}

// This single-operator example keeps one comparison in each private folder.
const input = await readFile(new URL("./snapshot.json", import.meta.url));
const lookup = action === "save" ? requestJobChecked : readJobStatusChecked;
const reply = await lookup("startup-1", input);

if (!reply.ok) {
  console.error(reply.outcome, "Stop. Check the original folder and snapshot.");
  process.exitCode = 1;
} else if (reply.receipt.status === "pending") {
  console.log("pending");
} else {
  const result = await readJobResult(reply.receipt);
  if (!result.ok) throw new Error("Could not read the saved result. Check the original queue.");
  console.log(JSON.stringify(result.value, null, 2));
}
