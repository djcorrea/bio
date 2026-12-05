import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
const originIndex = process.argv.indexOf("--origin");
let origin = "";
if (originIndex >= 0) {
  const url = new URL(process.argv[originIndex + 1]);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  )
    throw new Error("Informe somente a origem HTTPS do novo domínio.");
  origin = url.origin;
}
await mkdir("dist", { recursive: true });
await cp("public", "dist", { recursive: true });
if (origin) {
  for (const file of ["index.html", "rotina/index.html"]) {
    const path = resolve("dist", file);
    const html = await readFile(path, "utf8");
    await writeFile(
      path,
      html.replace(
        'content="/assets/og-card-malva.png"',
        `content="${origin}/assets/og-card-malva.png"`,
      ),
    );
  }
}
console.info(
  "Arquivos estáticos prontos em dist/." +
    (origin
      ? " OpenGraph configurado para " + origin + "."
      : " Ao definir seu domínio, repita com --origin https://seu-dominio.example."),
);
