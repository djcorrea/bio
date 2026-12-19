/* EDITE AQUI: textos, foto local e destinos em Base64.
 * Gere um destino com: npm run encode -- https://seu-destino.example
 * Base64 é uma representação reversível; não coloque senhas ou segredos aqui.
 * Destinos vazios ficam desativados, sem enviar o visitante a links de exemplo.
 */
export const CONFIG = Object.freeze({
  name: "Melissa Mello",
  headline: "ESPAÇO",
  headlineAccent: "PRIVADO",
  bio: "As fotos e vídeos que nunca vão aparecer no meu perfil aberto",
  photo: "/assets/melissa-malva.webp",
  primaryLabel: "✨ Meu Canto Exclusivo",
  telegramLabel: "🔒 Meu Telegram Oficial",
  destinations: Object.freeze({
    telegram: "aHR0cHM6Ly90Lm1lL21lbGlzc2luaGFzYWZhZGFib3Q=",
    main: "aHR0cHM6Ly9ob3RmYW5zLm1lL21lbGlzc2FtZWxsbz91dG1fc291cmNlPWluc3RhZ3JhbSZ1dG1fY2FtcGFpZ249YmlvX21lbGlzc2E=",
  }),
  fallbackPath: "/rotina/",
});
