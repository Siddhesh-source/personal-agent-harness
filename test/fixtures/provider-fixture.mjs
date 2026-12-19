let input = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => { input += chunk; });
process.stdin.on("end", () => {
  if (process.env.FAKE_PROVIDER_ERROR === "1") { process.stdout.write(JSON.stringify({ type: "error", error: { type: "provider.transport", message: "fixture transport failure" } }) + "\n"); return; }
  const delay = Number(process.env.FAKE_PROVIDER_DELAY_MS ?? 0);
  setTimeout(() => {
    if (process.env.FAKE_PROVIDER_EMPTY === "1") process.exit(0);
    process.stdout.write(JSON.stringify({ type: "step_start", part: { id: "fixture-start" } }) + "\n");
    process.stdout.write(JSON.stringify({ type: "text", part: { text: `received:${input.trim()}` } }) + "\n");
    process.stdout.write(JSON.stringify({ type: "step_finish", part: { cost: 0, tokens: { input: 4, output: 2, reasoning: 1, cache: { read: 3, write: 0 } } } }) + "\n");
    process.stderr.write(JSON.stringify({ token: "fixture-secret", message: "diagnostic" }) + "\n");
    process.exit(process.env.FAKE_PROVIDER_FAIL === "1" ? 7 : 0);
  }, delay);
});
