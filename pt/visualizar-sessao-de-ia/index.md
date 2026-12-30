# Visualizador e tarjador de sessões de IA

Abra um arquivo de sessão, leia-o como uma conversa e salve uma cópia sem as chaves, as senhas e os nomes que estão nele.

> Abra um arquivo JSONL de sessão do Claude Code ou do Codex e leia-o como uma conversa. Encontra chaves de API, senhas, e-mails e nomes, deixa você conferir cada um e salva uma cópia tarjada em JSONL, Markdown ou HTML. Nada é enviado.

Esta é uma ferramenta interativa de navegador em https://abox.tools/pt/visualizar-sessao-de-ia/. Os arquivos são processados no dispositivo que executa esse navegador. Compartilhamento deliberado e funções opcionais de rede são explicados na página. A seguir está sua explicação escrita; abra o endereço para usá-la.

## Seus arquivos de sessão são **processados no navegador**. Sem envio para processamento.

Uma sessão guarda mais do que a conversa: os arquivos que um agente leu, a saída de cada comando, os nomes das suas pastas e o que quer que tenha sido colado nela. Esta página a lê com JavaScript nesta aba. Ela não tem função de rede de espécie alguma, então a sessão não tem para onde ir.

- ✗ Sem envio
- ✗ Sem conta
- ✗ Nada nela é executado
- ✓ Funciona offline
- ✓ Código aberto

## Como compartilhar uma sessão de programação com IA sem compartilhar as suas chaves

1. **Escolha o arquivo da sessão.** O Claude Code os guarda em `~/.claude/projects/` e o Codex em `~/.codex/sessions/`. Cada sessão é um arquivo `.jsonl`.
2. **Percorra o que foi encontrado.** Chaves, senhas, números de cartão e de documento e endereços de e-mail já vêm marcados. Nomes, endereços e alguns telefones são palpites: aparecem identificados assim e ficam para você decidir, com as palavras em volta de cada um à mostra.
3. **Leia, e acrescente o que escapou.** A conversa fica abaixo da lista, com cada substituição destacada nela. Selecione o nome de um cliente ou de um projeto e tire isso também.
4. **Salve a cópia.** Em JSONL, para um programa que lê sessões; em Markdown, para uma issue ou um documento; ou como uma única página da web que qualquer pessoa pode abrir. O arquivo original não é alterado.

## A versão longa

[Como compartilhar uma sessão de programação com IA sem compartilhar os seus segredos](https://abox.tools/pt/guias/compartilhar-sessao-de-programacao-com-ia/): Onde o Claude Code e o Codex guardam os arquivos de sessão, o que há em um além da conversa, como tirar chaves, senhas e nomes antes de compartilhar, e o que fazer se havia uma chave de verdade ali.

## Também na caixa

- [Tarjador de texto para IA](https://abox.tools/pt/tarjar-texto-para-ia/): Troque nomes, telefones, e-mails e números de conta por etiquetas antes de colar, e depois transforme as etiquetas de volta nas palavras reais na resposta.
- [Explorador de números](https://abox.tools/pt/visualizar-numeros/): Digite qualquer número e veja-o crescer: uma pilha de livros, um jorro de água, um céu de estrelas, um monte de areia, uma contagem muito longa.
- [Calculadora de aumento](https://abox.tools/pt/calcular-aumento/): Digite os números impressos em um telescópio, binóculo, microscópio ou lupa e veja, em escala, a vista que eles dão.
- [Formatador de JSON](https://abox.tools/pt/formatar-json/): JSON, XML, HTML, CSS e YAML, formatados ou convertidos. Nada é colado no servidor de ninguém.

## Perguntas

### A minha sessão é enviada para algum lugar?

Não. O arquivo é lido por JavaScript nesta aba, e a página não tem função de rede de espécie alguma. A `Content-Security-Policy` dela lista todos os endereços que ela pode contatar, e nenhum deles pertence a este site. Desconecte da internet e ela continua funcionando.

### Ela encontra todos os segredos?

Não, e nada que funcione procurando padrões consegue. Ela reconhece as chaves de uns vinte serviços pelo jeito como começam, valores escritos ao lado de uma palavra como `password` ou `token`, blocos de chave privada, senhas dentro de endereços da web e números com dígito verificador. Uma senha mencionada numa frase, o nome de um cliente ou um projeto que ninguém deveria conhecer se parecem com qualquer outra palavra. É por isso que a conversa está na mesma página que a lista: leia-a, e acrescente o que escapou.

### Quais arquivos de sessão ela abre?

Os arquivos `.jsonl` que o Claude Code e o Codex gravam, incluindo o formato mais antigo do Codex, e uma lista simples de mensagens com `role` e `content`, como a maioria das APIs de chat usa. Os registros que ela não reconhece são contados, mantidos na cópia em JSONL e examinados como todo o resto.

### Ela só limpa as mensagens?

Não. Um arquivo de sessão muitas vezes guarda a mesma saída de ferramenta duas vezes, uma na mensagem e outra num campo ao lado, junto com a sua pasta de trabalho e o branch em que você estava. Cada string de cada registro é examinada e substituída, apareça ou não na conversa.

### O que acontece com as capturas de tela da sessão?

Elas são removidas da cópia em JSONL a menos que você desmarque a caixa, e nunca são gravadas nas cópias em Markdown ou HTML. Uma captura de tela pode mostrar qualquer coisa que estivesse na sua tela, e esta página não consegue ler uma imagem para conferir. Os blocos de raciocínio criptografados são removidos pelo mesmo motivo.

### Por que etiquetas em vez de retângulos pretos?

Porque a conversa ainda precisa fazer sentido. O mesmo endereço é `[EMAIL_1]` todas as vezes e um segundo é `[EMAIL_2]`, então quem lê consegue distinguir duas pessoas sem saber quem é nenhuma delas.

### Achei uma chave de verdade ali. Removê-la basta?

Não. Troque-a com quem a emitiu. Ela foi enviada a um provedor de modelo junto com o resto da conversa e continua no arquivo original no seu disco, além de qualquer backup dele. Uma cópia limpa só impede que ela vá mais longe.

### É grátis, e preciso de conta?

É grátis, e não há conta, nem login, nem período de teste. O site exibe publicidade, e é ela que paga a conta; os anúncios não recebem nada sobre a sua sessão.

## Como dá para conferir a promessa de privacidade

- **O processamento acontece neste navegador.** A ferramenta processa entradas e resultados no navegador. Seu código não os envia para processamento. Content-Security-Policy limita recursos e destinos, mas hosts permitidos podem receber solicitações: ela não inspeciona o conteúdo nem prova sozinha que nada é enviado. Compare código e solicitações da operação ou conclua a operação local desconectado.
- **Uma transcrição é mostrada como texto, nunca como página.** O que um agente leu veio de sites e do código de outras pessoas, e parte disso pode ter sido escrita para fazer alguma coisa ao ser exibida. Tudo o que há numa sessão é posto nesta página como caracteres simples. Nenhum link nela funciona, nenhuma imagem nela é carregada, e nenhum HTML nela vira HTML.
- **A cópia salva é examinada antes de chegar a você.** Depois da substituição, o texto pronto é examinado de novo em busca de cada valor que você marcou. Se algum ainda estiver lá, a página diz qual e não salva nada.
- **O que o Google carrega, e o que não chega até ele.** Os scripts de publicidade e de medição vêm do Google. Nenhum deles recebe um caractere da sua sessão, a contagem do que foi encontrado ou o nome do arquivo. Toda linha que lê uma sessão é servida desta origem e está listada no repositório.
- **Funciona offline.** Desligue a rede e a ferramenta continua igualzinha, porque nunca houve uma etapa de rede nela. Essa é a prova mais simples de todas.

**Confira você mesmo.** Nada do que está acima precisa ser aceito na fé. Esta página é gerada a partir dos modelos e da configuração do repositório por um script de compilação que você pode ler e rodar por conta própria, e o resultado vai para a branch `dist`. Ou seja, dá para comparar o que é servido com o que uma compilação das fontes produz: https://github.com/A-Box-of-Tools/website

Os primeiros arquivos que valem a leitura são `config/site.toml` para a Content-Security-Policy, `src/redact.js` para como cada string de cada linha é examinada, e `src/shared/sensitive-text.js` para os padrões em si.
