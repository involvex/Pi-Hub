import fs from "fs";
import fsp from "fs/promises";
import os from "os";
import path from "path";
import selfsigned from "selfsigned";

export interface HttpsCertBundle {
  key: string;
  cert: string;
}

interface CertMeta {
  hosts: string[];
  createdAt: string;
}

export function listLanIPv4(): string[] {
  const addresses: string[] = [];
  for (const list of Object.values(os.networkInterfaces())) {
    if (!list) continue;
    for (const addr of list) {
      if (addr.family === "IPv4" && !addr.internal) {
        addresses.push(addr.address);
      }
    }
  }
  return addresses;
}

function collectHosts(): string[] {
  const hosts = new Set<string>([
    "localhost",
    "127.0.0.1",
    "::1",
    os.hostname(),
    `${os.hostname()}.local`,
    "raspberrypi.local",
  ]);
  for (const ip of listLanIPv4()) {
    hosts.add(ip);
  }
  return [...hosts].filter(Boolean).sort();
}

function isIpAddress(value: string): boolean {
  return /^\d{1,3}(?:\.\d{1,3}){3}$/.test(value) || value.includes(":");
}

async function readExisting(
  keyPath: string,
  certPath: string,
  metaPath: string,
  hosts: string[],
): Promise<HttpsCertBundle | null> {
  try {
    const [key, cert, metaRaw] = await Promise.all([
      fsp.readFile(keyPath, "utf8"),
      fsp.readFile(certPath, "utf8"),
      fsp.readFile(metaPath, "utf8"),
    ]);
    const meta = JSON.parse(metaRaw) as CertMeta;
    const covered = new Set(meta.hosts || []);
    if (hosts.every((host) => covered.has(host)) && key && cert) {
      return { key, cert };
    }
  } catch {
    return null;
  }
  return null;
}

export async function ensureHttpsCerts(
  certDir: string,
): Promise<HttpsCertBundle> {
  await fsp.mkdir(certDir, { recursive: true });
  const keyPath = path.join(certDir, "key.pem");
  const certPath = path.join(certDir, "cert.pem");
  const metaPath = path.join(certDir, "meta.json");
  const hosts = collectHosts();

  const existing = await readExisting(keyPath, certPath, metaPath, hosts);
  if (existing) return existing;

  const pems = await selfsigned.generate(
    [{ name: "commonName", value: "Pi-Hub" }],
    {
      keySize: 2048,
      algorithm: "sha256",
      extensions: [
        { name: "basicConstraints", cA: false, critical: true },
        {
          name: "keyUsage",
          digitalSignature: true,
          keyEncipherment: true,
          critical: true,
        },
        { name: "extKeyUsage", serverAuth: true },
        {
          name: "subjectAltName",
          altNames: hosts.map((host) =>
            isIpAddress(host)
              ? { type: 7 as const, ip: host }
              : { type: 2 as const, value: host },
          ),
        },
      ],
    },
  );

  await Promise.all([
    fsp.writeFile(keyPath, pems.private, { encoding: "utf8", mode: 0o600 }),
    fsp.writeFile(certPath, pems.cert, { encoding: "utf8", mode: 0o644 }),
    fsp.writeFile(
      metaPath,
      JSON.stringify(
        { hosts, createdAt: new Date().toISOString() } satisfies CertMeta,
        null,
        2,
      ),
      "utf8",
    ),
  ]);

  try {
    fs.chmodSync(keyPath, 0o600);
  } catch {
    // Windows may ignore POSIX modes.
  }

  return { key: pems.private, cert: pems.cert };
}
