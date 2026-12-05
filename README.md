# Melissa Bio

Repositório: `https://github.com/djcorrea/bio`, branch `main`. O projeto está na raiz. Para hospedar, configure a raiz do serviço como `/`, use `npm start` em Node ou publique os arquivos gerados em `dist/` em hospedagem estática.

Página independente para substituir o link da bio. HTML, CSS, JavaScript e um servidor Node opcional, sem dependências. A foto atual é a imagem enviada em roupa malva, otimizada em WebP para carregamento leve; o avatar usa enquadramento CSS. Nada foi alterado no site HOTFANS.

## Rodar

Use Node 20 ou superior:

```sh
npm test
npm start
```

Acesse `http://localhost:8080`. Para trocar a porta, use a variável `PORT`. O projeto não precisa de `npm install`.

## Configurar os links e o texto

Edite `public/assets/config.js`. Nome, bio, rótulos, caminho da foto e destinos estão no topo. O botão principal já aponta para a página da Melissa com origem Instagram. A interface tem apenas um botão principal.

Gere Base64 a partir de uma URL HTTPS:

```sh
npm run encode -- https://seu-destino.example
```

Copie o resultado para `destinations.main`. **Não coloque senhas, tokens de autenticação ou outras informações secretas no arquivo público.** Base64 pode ser decodificado por qualquer pessoa que baixar o JavaScript. É ofuscação simples, não criptografia ou um controle de acesso.

Troque a foto local em `public/assets/melissa-malva.webp`. Para o enquadramento, edite `object-position` das classes `.portrait` e `.avatar` em `styles.css`. Se alterar o nome da criadora, atualize também o texto inicial/metadados de `index.html`, a página `rotina/index.html` e o cartão OpenGraph. O HTML inicial já mostra os textos essenciais antes do JavaScript carregar.

## Hospedar em outro domínio

O domínio ainda não foi definido. Para gerar arquivos estáticos prontos com OpenGraph absoluto:

```sh
npm run build -- --origin https://seu-novo-dominio.example
```

Publique **o conteúdo de `dist/` na raiz** do novo domínio, preservando `assets/` e `rotina/index.html`. Funciona em hospedagem estática; a pasta `public/` também pode ser publicada diretamente, mas ajuste `og:image` para a URL HTTPS absoluta do novo domínio.

- Netlify/Cloudflare Pages: `_headers` inclui CSP, política de referência e demais cabeçalhos. Configure a publicação de `dist` e o comando de build com seu domínio.
- VPS ou um serviço Node: use `npm start`; para servir a pasta já compilada, defina `SITE_DIR=dist`. O servidor liga em `0.0.0.0` e respeita `PORT`.
- Docker: `docker build -t melissa-bio .` e `docker run --rm -p 8080:8080 melissa-bio`.
- Apache/Nginx/outros: configure os cabeçalhos equivalentes aos de `_headers`; o arquivo `_headers` não é aplicado automaticamente por todos os provedores.
- Produção: use HTTPS no domínio e no destino dos botões. `/health` responde HTTP 200 no servidor Node.

Este pacote não altera DNS nem publica automaticamente em um domínio que você ainda não informou.

## Fluxo e acessibilidade

1. O único CTA abre o destino em um clique validado. Não existe confirmação de idade nesta página; o destino é responsável por seu próprio fluxo.
2. Não há link externo de destino no HTML estático nem navegação no carregamento. `DEST_B64` recebe o valor Base64 de `CONFIG.destinations.main` e só é decodificado no clique.
3. Cliques sintéticos e ambientes com `webdriver` seguem para `/rotina/`. A validação do CTA usa somente o clique confiável e a ausência do sinal webdriver.
4. O navegador comum navega diretamente. WebViews Android recebem Intent para Chrome. WebViews iOS recebem uma tentativa de Safari e, se ainda visíveis, uma tentativa alternativa antes do banner discreto aos 500 ms.
5. O banner não bloqueia a tela, pode ser fechado e contém cópia do link, com seleção manual se o Clipboard for negado. Timers e dados temporários são limpos quando a página é ocultada ou abandonada.
6. Teclado, foco visível e movimento reduzido continuam suportados. Sem JavaScript a apresentação permanece visível sem redirecionar.

## Limites da mitigação

As verificações de `webdriver` e `isTrusted` são heurísticas. Um bot pode falsificar sinais, ler o JavaScript ou observar o destino. Um navegador legítimo ou recurso de acessibilidade também pode ser classificado incorretamente. Não há garantia de bloquear bots, impedir scraping, esconder o destino ou obter aprovação em uma rede social. Use conteúdo e destinos compatíveis com as regras do canal.

No servidor Node, `BOT_FILTER=true` (padrão) encaminha os User-Agents pedidos para `/rotina/` somente na entrada. Essa página é uma apresentação estática da mesma criadora, sem CTAs externos. O filtro de servidor é opcional (`BOT_FILTER=false`). Em hospedagem apenas estática, o filtro por header não existe sem uma função/regra no provedor; as verificações no clique continuam funcionando. Bots podem trocar o User-Agent. Os assets públicos continuam públicos.

`robots.txt`, `noindex`, `nofollow` e `noarchive` são instruções voluntárias para crawlers, não autenticação. Nada desta solução substitui WAF, limitação de requisições ou uma proteção de bot validada no servidor quando necessária. Não há fingerprint enviado, pixels de marketing ou cookies de análise; a hospedagem pode manter seus próprios logs técnicos.

## Arquivos

- `public/index.html`: interface e banner iOS.
- `public/assets/config.js`: textos e destinos Base64.
- `public/assets/security.js`: funções pequenas de validação.
- `public/assets/app.js`: interação e fluxo de confirmação.
- `public/assets/styles.css`: visual responsivo.
- `public/rotina/index.html`: apresentação estática de fallback.
- `public/robots.txt`, `_headers`, `_redirects`: publicação estática.
- `server.mjs`: servidor, cabeçalhos e filtro opcional de User-Agent.
- `scripts/`: build estático e geração de Base64.
- `tests/`: testes de validação e HTTP.

Execute `npm test`. Testes automatizados de navegador devem verificar o caminho bloqueado com a automação real e testar o caminho humano com um ambiente simulado **apenas no teste**. Não existe flag pública de bypass na aplicação.


## Abertura em navegador externo em um clique

O card mantém seus textos, foto, cores e layout. Não há HTML, CSS ou JavaScript de confirmação de idade. O CTA chama o handoff sincronamente dentro do gesto do usuário, sem `await` antes da navegação.

- Android em Instagram/Facebook/TikTok: `intent://` com `scheme=https`, pacote `com.android.chrome` e `S.browser_fallback_url` HTTPS codificado.
- iPhone/iPad em WebView: tenta `x-safari-https://` imediatamente e `com-apple-mobilesafari-tab://` como alternativa aos 250 ms (ou imediatamente se a primeira atribuição lançar erro). Se a página seguir visível aos 500 ms, aparece somente um banner no topo: “••• → Abrir no navegador”, com “Copiar link”.
- Navegadores comuns: `location.assign` imediatamente.

Não existe API web capaz de garantir a troca para o navegador padrão. O Intent solicita especificamente Chrome; os esquemas iOS são tentativas, podem ser ignorados e não possuem garantia universal de suporte. O salto alternativo após timer também pode perder a autorização de gesto do usuário. O banner manual é o fallback quando o aplicativo restringe a saída. Testes automatizados validam a lógica e simulam esquemas; o lançamento real exige teste em aparelhos.

O filtro do servidor permite o navegador real do TikTok e bloqueia crawlers como Bytespider. Para publicar, envie `dist/` à hospedagem estática ou use o servidor Node na raiz. Fontes oficiais: [Android Intents no Chrome](https://developer.chrome.com/docs/android/intents) e [referência de esquemas Apple](https://developer.apple.com/library/archive/featuredarticles/iPhoneURLScheme_Reference/).

## Painel interno

`/admin` mostra visitas anônimas, etapas, rolagem, tempo ativo e cliques. Sem pixels, cookies de medição, IP armazenado ou pop-ups de consentimento. Retenção: 90 dias; visitas não equivalem a pessoas únicas. As tentativas de abertura externa não comprovam chegada ao HOTFANS. O painel requer `ADMIN_PASSWORD_HASH` (salt:hash scrypt de 32 bytes) e `ADMIN_SESSION_SECRET` aleatório no servidor; nenhum segredo deve ir em public/. Defina `BIO_DB_PATH=/data/insights.sqlite` e monte um volume persistente em /data. Cookies administrativos HttpOnly, SameSite=Strict, expiram em 8 horas; login limitado por tentativas. O Docker inicia sem privilégios após preparar o volume.
