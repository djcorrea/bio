# Melissa Bio

Repositório: `https://github.com/djcorrea/bio`, branch `main`. O projeto está na raiz. Para hospedar, configure a raiz do serviço como `/`, use `npm start` em Node ou publique os arquivos gerados em `dist/` em hospedagem estática.

Página independente para substituir o link da bio. HTML, CSS, JavaScript e um servidor Node opcional, sem dependências. A foto entregue é a primeira foto anexada, mantida sem alterações; o avatar usa enquadramento CSS. Nada foi alterado no site HOTFANS.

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

Troque a foto local em `public/assets/melissa.jpg`. Para o enquadramento, edite `object-position` das classes `.portrait` e `.avatar` em `styles.css`. Se alterar o nome da criadora, atualize também o texto inicial/metadados de `index.html`, a página `rotina/index.html` e o cartão OpenGraph. O HTML inicial já mostra os textos essenciais antes do JavaScript carregar.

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

1. Não há links externos de destino em tags `a`, atributos `href` ou redirects automáticos no carregamento. Os CTAs são botões.
2. Interações confiáveis de mouse, toque, rolagem e teclado são registradas apenas em memória.
3. O primeiro clique é validado. Sinais inválidos levam a `/rotina/`, sem mensagem de erro.
4. Um clique válido abre um diálogo nativo, com foco contido, suporte a Escape e cancelamento. Ele explica que o próximo espaço é destinado a adultos.
5. Só a confirmação confiável permite decodificar o destino HTTPS e chamar `location.assign`. A declaração de idade **não é uma verificação documental de idade**.
6. O retorno pelo navegador não reutiliza uma confirmação anterior. Teclado tem foco visível; o site respeita movimento reduzido.
7. Sem JavaScript, a apresentação continua visível, sem liberar destinos ou redirecionar.

## Limites da mitigação

As verificações de `webdriver`, `isTrusted`, interação prévia e dimensões são heurísticas. Um bot pode falsificar sinais, ler o JavaScript ou observar o destino. Um navegador legítimo ou recurso de acessibilidade também pode ser classificado incorretamente. Não há garantia de bloquear bots, impedir scraping, esconder o destino ou obter aprovação em uma rede social. Use conteúdo e destinos compatíveis com as regras do canal.

No servidor Node, `BOT_FILTER=true` (padrão) encaminha os User-Agents pedidos para `/rotina/` somente na entrada. Essa página é uma apresentação estática da mesma criadora, sem CTAs externos. O filtro de servidor é opcional (`BOT_FILTER=false`). Em hospedagem apenas estática, o filtro por header não existe sem uma função/regra no provedor; as verificações no clique continuam funcionando. Bots podem trocar o User-Agent. Os assets públicos continuam públicos.

`robots.txt`, `noindex`, `nofollow` e `noarchive` são instruções voluntárias para crawlers, não autenticação. Nada desta solução substitui WAF, limitação de requisições ou uma proteção de bot validada no servidor quando necessária. Não há fingerprint enviado, pixels de marketing ou cookies de análise; a hospedagem pode manter seus próprios logs técnicos.

## Arquivos

- `public/index.html`: interface e confirmação.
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


## Abertura em navegador externo (integração adicionada)

O layout e o fluxo de idade permanecem iguais. O clique de confirmação, ainda dentro de um gesto confiável, decodifica `DEST_B64` (lido de `CONFIG.destinations.main`) e chama o módulo `external-browser.js`:

- Android em Instagram/Facebook/TikTok: tenta `intent://` para o pacote `com.android.chrome`, com `S.browser_fallback_url` HTTPS codificado. Se a atribuição ao esquema lançar erro, navega ao destino HTTPS.
- iPhone/iPad em WebView: tenta `x-safari-https://`. Após 400 ms, se a página continuar visível, abre instruções e um botão “Copiar link”. Ao sair da página ou deixá-la oculta, o timer é cancelado. A cópia só indica sucesso depois de `clipboard.writeText` resolver; se a permissão for negada, o link fica selecionado para cópia manual.
- Chrome/Safari/outros navegadores comuns: usa `location.assign` normalmente.

O JavaScript verifica `event.isTrusted` e `navigator.webdriver` antes de abrir ou copiar. Não há decodificação do destino no carregamento. Não existe API web que garanta abrir o navegador padrão de todo celular. O pacote Android solicita especificamente o Chrome, mesmo que outro navegador seja o padrão. O esquema `x-safari-https` é uma tentativa solicitada, sem garantia universal ou contrato público da Apple; a instrução manual é parte essencial do fluxo. O nome e a posição do menu podem variar entre versões dos aplicativos.

O filtro do servidor continua bloqueando crawlers conhecidos como `Bytespider`, mas o identificador `TikTok` isolado agora é permitido: ele também é utilizado pelo navegador real do aplicativo e bloquearia a nova integração antes do clique.

Para substituir em uma hospedagem estática, publique novamente `dist/`. Foram atualizados `assets/app.js` e adicionados `assets/external-browser.js`, o diálogo de instruções em `index.html` e regras CSS limitadas a esse diálogo. Em hospedagem Node, atualize também `server.mjs`. Fontes oficiais sobre limitações e esquemas: [Android Intents no Chrome](https://developer.chrome.com/docs/android/intents) e [referência de esquemas da Apple](https://developer.apple.com/library/archive/featuredarticles/iPhoneURLScheme_Reference/).
