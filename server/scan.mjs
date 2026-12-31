import { spawn } from "node:child_process";
import { createConnection } from "node:net";
export function daemon(bytes, host, port = 3310) {
  return new Promise((resolve, reject) => {
    const socket = createConnection({ host, port });
    const fail = () => {
      socket.destroy();
      reject(Error("تعذّر اجتياز فحص أمان الملف"));
    };
    const timer = setTimeout(fail, 20000);
    socket.once("close", () => {
      clearTimeout(timer);
      if (!done) fail();
    });
    let done = false,
      response = "";
    socket.once("error", fail);
    socket.once("connect", () => {
      if (!bytes) {
        socket.write("zPING\0");
        return;
      }
      socket.write("zINSTREAM\0");
      for (let offset = 0; offset < bytes.length; offset += 65536) {
        const part = bytes.subarray(offset, offset + 65536),
          size = Buffer.alloc(4);
        size.writeUInt32BE(part.length);
        socket.write(size);
        socket.write(part);
      }
      socket.write(Buffer.alloc(4));
    });
    socket.on("data", (buf) => {
      response += buf.toString();
      if (response.length > 1024) return fail();
      if (!response.includes("\0")) return;
      if (response !== (bytes ? "stream: OK\0" : "PONG\0")) return fail();
      done = true;
      clearTimeout(timer);
      socket.destroy();
      resolve();
    });
  });
}
export function scan(bytes) {
  if (process.env.CLAMD_HOST) return daemon(bytes, process.env.CLAMD_HOST);
  return new Promise((resolve, reject) => {
    const fail = () => reject(Error("تعذّر اجتياز فحص أمان الملف"));
    const child = spawn(process.env.CLAMDSCAN, ["--no-summary", "-"], {
      timeout: 20000,
      stdio: ["pipe", "ignore", "ignore"],
      windowsHide: true,
    });
    child.on("error", fail);
    child.on("exit", (code) => (code === 0 ? resolve() : fail()));
    child.stdin.on("error", fail);
    child.stdin.end(bytes);
  });
}
