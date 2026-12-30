# Arquivo para Markdown

Transforme um PDF, um documento do Word ou uma planilha em Markdown limpo para as suas notas ou para uma IA. Com títulos, listas e tabelas.

> Converta um arquivo PDF, .docx ou .xlsx em Markdown no navegador. Mantém títulos, listas, tabelas, links e notas de rodapé, e diz o que deixou de fora. Para notas, wikis e prompts de IA. Páginas digitalizadas não têm texto a converter. Nada é enviado.

Esta é uma ferramenta interativa de navegador em https://abox.tools/pt/arquivo-para-markdown/. Os arquivos são processados no dispositivo que executa esse navegador. Compartilhamento deliberado e funções opcionais de rede são explicados na página. A seguir está sua explicação escrita; abra o endereço para usá-la.

## Seus arquivos são **processados no navegador**. Sem envio para processamento.

O arquivo é aberto e convertido por JavaScript nesta aba. Quase todo mundo que quer Markdown está prestes a escolher o que uma IA vai ver, e essa escolha vale pouco se o arquivo inteiro já foi enviado a um conversor.

- ✗ Sem envio
- ✗ Sem limite de páginas
- ✗ Sem conta
- ✓ Funciona offline
- ✓ Código aberto

## Como converter um arquivo em Markdown

1. **Arraste o arquivo.** Um PDF, um `.docx` ou um `.xlsx`. Vários de uma vez são convertidos um depois do outro.
2. **Leia o que ficou de fora.** Imagens, comentários, exclusões controladas, planilhas ocultas e páginas sem texto são contadas acima do resultado.
3. **Dê uma olhada no resultado.** Principalmente com um PDF, em que os títulos e as tabelas são deduzidos do jeito como a página está disposta.
4. **Copie ou salve.** Como arquivo `.md`, ou todos eles num só ZIP.

## A versão longa

[Como transformar um documento em Markdown](https://abox.tools/pt/guias/transformar-documento-em-markdown/): Tire Markdown limpo de um PDF, .docx ou .xlsx para notas, uma wiki ou um prompt de IA. De qual arquivo partir, o que se perde, como conferir tabelas e títulos, e o que fazer com uma digitalização.

## Também na caixa

- [Extrator de recibos e faturas](https://abox.tools/pt/extrair-recibos-faturas/): Leia fotos, revise campos e recortes e prepare anexos comprimidos e totais para seu aplicativo de e-mail.
- [Imagens para PDF](https://abox.tools/pt/imagens-para-pdf/): Coloque suas imagens num documento só.
- [Digitalizador de documentos](https://abox.tools/pt/digitalizar-documentos/): Fotografe a página. Você recebe de volta algo com cara de digitalização.
- [Cópia de documento](https://abox.tools/pt/copia-documento-frente-e-verso/): Os dois lados do cartão, numa folha só, no tamanho real.

## Perguntas

### Dá para converter um PDF digitalizado?

Não. Uma digitalização é a imagem de uma página, e esta página lê texto. Ela avisa quando um PDF, ou algumas das páginas dele, não tem nenhum. Se o seu scanner ou programa de PDF consegue reconhecer texto, rode isso primeiro e converta o arquivo novo.

### Quais arquivos ela aceita?

PDF, Word (`.docx`) e Excel (`.xlsx`), também com macros, que são ignoradas. Arquivos `.doc` e `.xls` mais antigos precisam antes ser salvos no formato novo, e uma senha precisa ser retirada antes.

### Por que um título ou uma tabela saiu errado?

Um PDF não diz o que é título, lista ou tabela. Ele só tem letras em pontos de uma página, então isso é deduzido: letras maiores são um título, e pedaços alinhados são uma tabela. A maioria dos relatórios sai bem. Páginas de revista e formulários muitas vezes não. Se você tem o arquivo do Word, converta esse.

### O que acontece com imagens e gráficos?

Ficam de fora e são contados. Se uma imagem num documento do Word tem uma descrição, ela entra no lugar da imagem.

### O que ela faz com alterações controladas e comentários?

Você recebe o documento como se todas as alterações tivessem sido aceitas. Texto excluído, texto oculto e comentários ficam de fora, para que você não os entregue a alguém por acidente, e você é informado de quantos havia.

### As fórmulas de uma planilha são mantidas?

Você recebe o resultado que o Excel salvou com cada fórmula, e não a fórmula. As datas são escritas como ano-mês-dia, e as porcentagens mantêm o sinal. Planilhas e linhas ocultas ficam de fora e são contadas.

### O meu arquivo é enviado?

Não. Ele é convertido por JavaScript nesta aba, e a página não tem função de rede de espécie alguma. Funciona com a rede desligada. Se você colar o resultado num chat de IA, é ali que ele sai do seu dispositivo.

### É grátis, e tem limite?

É grátis, sem conta e sem limite de páginas. Uma pasta de trabalho rende no máximo 300.000 células. O site exibe publicidade, e é ela que paga a conta; os anúncios não recebem nada sobre o seu arquivo.

## Como dá para conferir a promessa de privacidade

- **O processamento acontece neste navegador.** A ferramenta processa entradas e resultados no navegador. Seu código não os envia para processamento. Content-Security-Policy limita recursos e destinos, mas hosts permitidos podem receber solicitações: ela não inspeciona o conteúdo nem prova sozinha que nada é enviado. Compare código e solicitações da operação ou conclua a operação local desconectado.
- **Nada no arquivo é executado nem exibido como página.** As macros nem chegam a ser abertas. O resultado é texto simples numa caixa, e qualquer HTML escrito no documento é neutralizado, então continua sendo texto onde quer que você o cole.
- **O que o Google carrega, e o que não chega até ele.** Os scripts de publicidade e de medição vêm do Google. Nenhum deles recebe uma palavra do arquivo, o nome ou o tamanho dele. Toda linha que lê um arquivo é servida desta origem e está listada no repositório.
- **Funciona offline.** Desligue a rede e a ferramenta continua igualzinha, porque nunca houve uma etapa de rede nela. Essa é a prova mais simples de todas.

**Confira você mesmo.** Nada do que está acima precisa ser aceito na fé. Esta página é gerada a partir dos modelos e da configuração do repositório por um script de compilação que você pode ler e rodar por conta própria, e o resultado vai para a branch `dist`. Ou seja, dá para comparar o que é servido com o que uma compilação das fontes produz: https://github.com/A-Box-of-Tools/website

Os primeiros arquivos que valem a leitura são `config/site.toml` para a Content-Security-Policy, e `src/from-pdf.js`, `src/from-word.js` e `src/from-excel.js` para como cada tipo de arquivo é lido.
