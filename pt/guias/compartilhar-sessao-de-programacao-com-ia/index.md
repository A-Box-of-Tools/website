# Como compartilhar uma sessão de programação com IA sem compartilhar os seus segredos

Alguém pediu a transcrição de uma sessão com um agente de código. O arquivo está no seu disco, é fácil de mandar, e guarda bem mais do que a conversa. Aqui está o que há nele, como obter uma cópia limpa, e o que uma cópia limpa não resolve.

[Abrir Visualizador e tarjador de sessões de IA](https://abox.tools/pt/visualizar-sessao-de-ia/): Abra um arquivo de sessão, leia-o como uma conversa e salve uma cópia sem as chaves, as senhas e os nomes que estão nele.

Última atualização 28 de dezembro de 2026

## A resposta curta

Abra o arquivo no [Visualizador e tarjador de sessões de IA](https://abox.tools/pt/visualizar-sessao-de-ia/), percorra a lista do que ele encontrou, leia a conversa em busca do que ele não tinha como saber, e salve a cópia. Mande a cópia. Se havia uma chave de verdade ali, troque essa chave também.

## Encontrando o arquivo

O Claude Code grava um arquivo por sessão em `~/.claude/projects/`, numa pasta com o nome da pasta em que você estava trabalhando, com as barras trocadas por hifens. O Codex os grava em `~/.codex/sessions/`, separados em anos, meses e dias. Os dois são `.jsonl`: um registro em cada linha, acrescentado conforme a sessão avança. O arquivo mais novo é geralmente o que você quer.

As pastas começam com um ponto, então uma janela de arquivos pode não mostrá-las. Digite o caminho no campo do nome da janela, ou num Mac aperte `Cmd`+`Shift`+`.` para mostrar as pastas ocultas.

## O que há nele além da conversa

- **Todos os arquivos que o agente leu**, por inteiro, no momento em que os leu. Se ele olhou o `.env` para ver como algo estava configurado, o conteúdo do `.env` está na sessão.
- **A saída de cada comando**, incluindo os que você não acompanhou. Listagens de variáveis de ambiente, linhas de banco de dados e rastros de pilha com um endereço dentro vão todos parar aqui.
- **As suas pastas.** Um caminho como `/Users/your.name/clients/their-name/` diz quem você é e para quem trabalha, em quase todas as linhas.
- **Segundas cópias.** A saída de uma ferramenta muitas vezes é gravada duas vezes, uma como mensagem e outra num campo ao lado dela. Quem limpa à mão num editor de texto tende a achar a primeira.
- **Imagens.** Uma captura de tela que você colou fica guardada no arquivo, e mostra o que quer que estivesse na tela.

## Percorrendo a lista

![A lista do que foi encontrado na sessão de exemplo, agrupada em chaves de API, senhas, endereços de e-mail, telefones, nomes e nomes de conta, cada item com uma caixa de seleção e as palavras em volta dele.](https://abox.tools/screens/share-an-ai-coding-session/found.webp)

O que a sessão de exemplo entrega. Um palpite aparece identificado como palpite, e não vem marcado.

O que pode ser reconhecido com certeza, ou quase, já começa marcado: uma chave que começa do jeito que as chaves daquele emissor começam, um valor ao lado da palavra `password`, um número de cartão cujo dígito verificador está certo. O que é apenas provável aparece como palpite e fica com você. Nomes são sempre palpites, porque nada na grafia de uma palavra diz que ela é o nome de alguém.

Marcar um valor o tira de todo lugar, não só de onde ele foi visto. Uma senha de banco de dados encontrada num arquivo de configuração some também da mensagem de erro quarenta linhas depois.

## O que só você consegue achar

Nenhum padrão sabe que o nome de um projeto é confidencial, que “o escritório de Leeds” identifica um cliente, ou que a senha foi dada numa frase sem a palavra “password”. Leia a conversa inteira uma vez. Quando vir alguma coisa, selecione-a e aperte “Tirar o que selecionei”.

Depois ligue “Mostrar com as substituições feitas” e passe os olhos de novo como a pessoa que vai recebê-la. O que está na tela é o que vai estar no arquivo.

![A conversa de exemplo com etiquetas como SECRET_1, EMAIL_1 e USER_1 no lugar da chave, do endereço e do nome da conta.](https://abox.tools/screens/share-an-ai-coding-session/replaced.webp)

O mesmo valor tem a mesma etiqueta todas as vezes, então ainda dá para acompanhar a conversa.

## Em qual formato salvar

Escolha **JSONL** quando um programa for lê-la: um relato de bug para quem faz o agente, ou um script seu. Todos os registros são mantidos, e só os valores que você marcou mudam. Escolha **Markdown** para uma issue ou um documento, e **uma página da web** para alguém que só quer ler. Esses dois contêm apenas o que a página está configurada para mostrar, então uma sessão longa fica muito mais curta com as chamadas de ferramentas desligadas.

## Se havia uma chave de verdade nela

Troque-a, com quem a emitiu, quer você compartilhe a sessão ou não. Ela já foi enviada à empresa que opera o modelo como parte da conversa, e continua no arquivo original e em qualquer backup da sua pasta pessoal. Tirá-la de uma cópia impede que ela vá mais longe. Só uma chave nova deixa a antiga sem valor.

## Por que não colar num visualizador online

Porque o arquivo que preocupa você é o que você estaria enviando. A ferramenta daqui é uma página de JavaScript que lê o arquivo no seu próprio computador, e funciona com a rede desligada. Veja [É seguro colar texto numa ferramenta online?](https://abox.tools/pt/guias/e-seguro-colar-texto-em-ferramenta-online/) para como conferir uma afirmação dessas em vez de acreditar nela.
