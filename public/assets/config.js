/* EDITE AQUI: textos, foto local e destinos em Base64.
 * Gere um destino com: npm run encode -- https://seu-destino.example
 * Base64 é uma representação reversível; não coloque senhas ou segredos aqui.
 * Destinos vazios ficam desativados, sem enviar o visitante a links de exemplo.
 */
export const CONFIG = Object.freeze({
  name: "Melissa Mello",
  eyebrow: "Um espaço só meu, feito para compartilhar.",
  headline: "Um pouquinho",
  headlineAccent: "mais de mim.",
  bio: "Entre, fique à vontade e descubra o meu cantinho além das redes.",
  photo: "/assets/melissa.jpg",
  primaryLabel: "Conhecer meu espaço",
  destinations: Object.freeze({
    main: "aHR0cHM6Ly9ob3RmYW5zLm1lL21lbGlzc2FtZWxsbz91dG1fc291cmNlPWluc3RhZ3JhbSZ1dG1fY2FtcGFpZ249YmlvX21lbGlzc2E=",
  }),
  fallbackPath: "/rotina/",
});
