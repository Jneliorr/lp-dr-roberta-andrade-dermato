# Dra. Roberta Andrade · Dermatologia · V2 editorial

A versão 2 é independente da original. Execute os comandos nesta pasta. Prévia local em português do Brasil, com `noindex,nofollow`. Nenhuma publicação foi feita.

## Visualizar e editar

Abra o `index.html` da raiz para ver a prévia, inclusive a comparação dos casos disponíveis neste computador. Nesse modo, o arco usa imagens HTML, sem WebGL. O menu, o carrossel de avaliações e o conteúdo editorial continuam em HTML, CSS e JavaScript. Os novos componentes em React e TypeScript ficam em `src/` e são montados nos pontos de interação da página.

Para desenvolver com Node.js e npm, execute os comandos na pasta do projeto.

- `npm ci` instala as versões do arquivo de dependências.
- `npm run dev` inicia a prévia local em `http://127.0.0.1:5173`. Recarregue depois de editar. Em HTTP, o arco carrega o OGL ao se aproximar da tela, se houver suporte e o visitante permitir movimento.
- `npm run build` valida o TypeScript, gera `assets/app.js` e `assets/ogl.mjs` e monta a versão de distribuição em `dist/`.
- `npm test` refaz o build e executa os testes de integração em Chrome instalado. Para Edge, defina a variável de ambiente `BROWSER_CHANNEL` como `msedge`. Os testes bloqueiam a navegação externa. Nenhuma mensagem é enviada.

## Uso das imagens

**Não publique a raiz do projeto nem o ZIP de prévia local.** A pasta `assets/resultados/` inclui pares de fotos de pacientes apenas para revisão local. Está excluída do Git e da distribuição. O componente também verifica a origem da página antes de carregar as fotos e confirma a proporção dos pares. Os arquivos de imagem precisam permanecer fora da hospedagem até autorização formal para uso no site. A restrição no navegador por si só não protege arquivos enviados a um servidor.

A [ficha de conteúdo](briefing-roberta-andrade.md) registra informações, fontes e decisões de edição. Não há fotos clínicas geradas por IA. As tarjas publicadas pela médica foram preservadas. O retrato em `assets/estetica.webp` vem do [Instagram da médica](https://www.instagram.com/p/DgvfrViGEJz/?img_index=7). Os retratos da médica, os ambientes e os casos são reais.

## Componentes

- `src/Comparisons.tsx` contém o comparador, a navegação de casos, os avisos e os links das publicações.
- `src/Gallery.tsx`, `src/arc.ts` e `src/arcGL.ts` controlam a galeria, os gestos e a ampliação. Fotos e miniaturas ficam em `assets/galeria/`.
- `src/Booking.tsx` centraliza o telefone, as áreas, as mensagens e as opções de contato. A seção de contato e a janela de agendamento usam o mesmo componente. Se o visitante já escolheu uma unidade ou tratamento, essa escolha passa para a mensagem. A equipe confirma a disponibilidade pelo WhatsApp. Os eventos enviados para `window.dataLayer` contêm apenas `event` e `area`. Não foi instalado um contêiner GTM.
- `styles.css` e `interactions.css` usam a mesma paleta e as fontes locais. Edite o código em `src/` e regenere os arquivos compilados.

## Antes de publicar

1. Confirmar com a responsável os textos, o uso das fotos, a adaptação do monograma e a reprodução dos trechos de avaliações. A assinatura é tipográfica.
2. Confirmar o CEP e os horários de Niterói. Foi usado o CEP da Doctoralia. A disponibilidade é consultada com a equipe.
3. Com o domínio aprovado, configurar `canonical`, `og:url` e `og:image` em HTTPS absoluto. Remover `noindex,nofollow` somente ao liberar a indexação.
4. Gerar o build e usar apenas o conteúdo de `dist/`, sem fotos de antes e depois. O ZIP de distribuição corresponde a essa pasta. Não inclua fotos clínicas em `dist/`, mesmo em compilações anteriores.
