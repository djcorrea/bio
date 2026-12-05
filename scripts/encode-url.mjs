const raw = process.argv[2];
try {
  const url = new URL(raw);
  if (url.protocol !== "https:" || url.username || url.password)
    throw new Error("invalid");
  process.stdout.write(Buffer.from(url.href, "utf8").toString("base64") + "\n");
} catch {
  console.error(
    "Uso: npm run encode -- https://seu-destino.example (somente HTTPS, sem credenciais)",
  );
  process.exitCode = 1;
}
