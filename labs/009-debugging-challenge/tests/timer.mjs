import { performance } from "node:perf_hooks";
const end = performance.now() + 60 * 60 * 1000;
console.log("60 minutes. Ctrl+C ends only the timer.");
const tick = setInterval(() => {
  const left = Math.max(0, Math.ceil((end - performance.now()) / 1000));
  console.log(Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0"));
  if (!left) clearInterval(tick);
}, 10000);
