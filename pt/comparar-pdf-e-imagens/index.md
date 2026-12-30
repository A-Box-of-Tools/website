# Comparador de PDFs e imagens

Dê a versão que você mandou e a versão que recebeu de volta. A ferramenta lista cada palavra alterada num PDF, ou marca cada parte alterada de uma imagem.

> Compare duas versões de um PDF ou de uma imagem no navegador. Veja cada palavra alterada, acrescentada, removida ou movida com a sua página, ou cada parte de uma imagem que difere, enquadrada e numerada. Nada é enviado.

Esta é uma ferramenta interativa de navegador em https://abox.tools/pt/comparar-pdf-e-imagens/. Os arquivos são processados no dispositivo que executa esse navegador. Compartilhamento deliberado e funções opcionais de rede são explicados na página. A seguir está sua explicação escrita; abra o endereço para usá-la.

## Seus arquivos são **processados no navegador**. Sem envio para processamento.

Os dois arquivos são abertos e comparados por JavaScript nesta aba. O que as pessoas comparam são contratos, propostas e projetos que ainda não saíram, e sempre aos pares, então nenhuma das versões é enviada a lugar algum.

- ✗ Sem envio
- ✗ Sem limite de páginas
- ✗ Sem conta
- ✓ Funciona offline
- ✓ Código aberto

## Como comparar duas versões de um PDF ou de uma imagem

1. **Arraste as duas versões.** A antiga à esquerda e a nova à direita, ou as duas juntas. Troque-as se ficaram ao contrário.
2. **Leia a lista.** Num PDF, cada item é uma palavra ou um trecho que foi alterado, acrescentado, removido ou movido. Numa imagem, cada um é um lugar numerado.
3. **Aperte um item para vê-lo.** As duas versões se abrem naquele lugar, com a mudança marcada em cada uma.
4. **Salve o que precisar.** A lista como arquivo de texto, ou a imagem nova com os seus quadros.

## A versão longa

[Como comparar duas versões de um PDF](https://abox.tools/pt/guias/comparar-duas-versoes-de-um-pdf/): Encontre cada palavra que mudou num contrato, orçamento ou relatório que mandaram de volta para você. O que uma comparação de palavras não vê, o que fazer com digitalizações e assinaturas, e como comparar também a aparência de uma página.

## Também na caixa

- [PDF para CSV](https://abox.tools/pt/pdf-para-csv/): Transforme tabelas detectadas de PDFs com texto em linhas para uma planilha.
- [Arquivo para Markdown](https://abox.tools/pt/arquivo-para-markdown/): Transforme um PDF, um documento do Word ou uma planilha em Markdown limpo para as suas notas ou para uma IA. Com títulos, listas e tabelas.
- [Extrator de recibos e faturas](https://abox.tools/pt/extrair-recibos-faturas/): Leia fotos, revise campos e recortes e prepare anexos comprimidos e totais para seu aplicativo de e-mail.
- [Imagens para PDF](https://abox.tools/pt/imagens-para-pdf/): Coloque suas imagens num documento só.

## Perguntas

### O que exatamente é comparado num PDF?

As palavras, na ordem, e se as imagens das páginas foram trocadas. Isso encontra um número alterado, uma cláusula apagada e um parágrafo que mudou de lugar. Não enxerga uma mudança de fonte ou de cor, um traço por cima de algo, uma assinatura, nem nada que esteja dentro de uma imagem. Se isso importa, salve as páginas como imagens e compare essas aqui.

### Por que a página é desenhada de um jeito tão simples?

Desenhar um PDF exatamente como ele é exige um programa grande só para isso, e este site não traz um. O desenho põe cada palavra no lugar dela para que você a encontre. Abra o arquivo em si para ver a aparência dele.

### Um parágrafo passou para a página seguinte. Tudo depois dele fica marcado?

Não. As palavras são comparadas como um só texto longo, então uma quebra de linha ou de página em outro lugar não é uma mudança.

### Dá para comparar documentos digitalizados?

Uma digitalização é a imagem de uma página, sem palavras dentro, e a página avisa quando foi isso que você entregou. Salve cada página como imagem e compare essas. Duas digitalizações de uma mesma folha nunca ficam alinhadas com exatidão, então espere muitas diferenças pequenas.

### Por que partes da minha imagem que me parecem iguais aparecem marcadas?

Salvar um JPEG de novo muda um pouco quase todos os pixels. O controle deslizante define quanto disso é ignorado. Mova-o para a direita até só sobrarem mudanças de verdade, ou todo para a esquerda para ver tudo.

### E se as duas imagens não tiverem o mesmo tamanho?

Se elas têm a mesma proporção, a segunda é redimensionada para coincidir. Se foram acrescentadas linhas, como quando um banner aparece numa página da web, o resto é realinhado primeiro. Caso contrário, elas são comparadas a partir do canto superior esquerdo, e a página avisa.

### Os meus arquivos são enviados?

Não. Eles são lidos por JavaScript nesta aba, e a página não tem função de rede de espécie alguma. Funciona com a rede desligada.

### É grátis, e tem limite?

É grátis, sem conta e sem limite de páginas. Uma imagem pode ter até 50 milhões de pixels. O site exibe publicidade, e é ela que paga a conta; os anúncios não recebem nada sobre os seus arquivos.

## Como dá para conferir a promessa de privacidade

- **O processamento acontece neste navegador.** A ferramenta processa entradas e resultados no navegador. Seu código não os envia para processamento. Content-Security-Policy limita recursos e destinos, mas hosts permitidos podem receber solicitações: ela não inspeciona o conteúdo nem prova sozinha que nada é enviado. Compare código e solicitações da operação ou conclua a operação local desconectado.
- **Nenhum dos arquivos é alterado.** Os dois são apenas lidos. A lista e a imagem marcada são arquivos novos, criados quando você pede.
- **O que o Google carrega, e o que não chega até ele.** Os scripts de publicidade e de medição vêm do Google. Nenhum deles recebe uma palavra, um pixel, um nome de arquivo ou a contagem de mudanças. Toda linha que lê um arquivo é servida desta origem e está listada no repositório.
- **Funciona offline.** Desligue a rede e a ferramenta continua igualzinha, porque nunca houve uma etapa de rede nela. Essa é a prova mais simples de todas.

**Confira você mesmo.** Nada do que está acima precisa ser aceito na fé. Esta página é gerada a partir dos modelos e da configuração do repositório por um script de compilação que você pode ler e rodar por conta própria, e o resultado vai para a branch `dist`. Ou seja, dá para comparar o que é servido com o que uma compilação das fontes produz: https://github.com/A-Box-of-Tools/website

Os primeiros arquivos que valem a leitura são `config/site.toml` para a Content-Security-Policy, e `src/compare-words.js` e `src/compare-pixels.js` para as duas comparações.
