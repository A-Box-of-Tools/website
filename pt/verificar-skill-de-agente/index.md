# Verificador de skills de agente

Abra uma skill, veja o texto escondido, os comandos, o que ela pode fazer sem perguntar e aonde se conecta, e leia-a antes que o seu agente leia.

> Abra uma pasta de skill do Claude Code ou do Codex, um .zip ou um SKILL.md e veja Unicode escondido, comandos arriscados, permissões, hooks, hosts, chaves vazadas e erros de formato, com a linha de cada um. Nada é executado nem enviado, e nada é chamado de seguro.

Esta é uma ferramenta interativa de navegador em https://abox.tools/pt/verificar-skill-de-agente/. Os arquivos são processados no dispositivo que executa esse navegador. Compartilhamento deliberado e funções opcionais de rede são explicados na página. A seguir está sua explicação escrita; abra o endereço para usá-la.

## Seus arquivos de skill são **processados no navegador**. Sem envio para processamento.

A skill é lida por JavaScript nesta aba. Nada nela é executado, nenhum link nela é seguido, e nada dela é enviado a nós ou a um modelo. Isso também quer dizer que ninguém fica sabendo sobre qual skill você estava em dúvida.

- ✗ Sem envio
- ✗ Nada é executado
- ✗ Sem conta
- ✓ Funciona offline
- ✓ Código aberto

## Como verificar uma skill de agente antes de instalá-la

1. **Pegue a skill sem instalá-la.** Baixe a pasta ou o arquivo compactado. Ainda não a ponha em `.claude/skills` nem em `.agents/skills`, porque um agente pode carregá-la dali.
2. **Arraste-a para cá.** A pasta, um arquivo `.zip` ou `.skill`, ou só o texto de um `SKILL.md`.
3. **Leia o que foi sinalizado.** Texto escondido, código buscado na web, permissões, hooks e lugares onde se guardam chaves vêm primeiro. Aperte o nome do arquivo para ver a linha no lugar em que ela está.
4. **Leia o resto.** A maioria das skills é curta. Pergunte-se, a cada passo, se ele cabe numa skill que faz o que esta diz fazer.

## A versão longa

[Como verificar uma skill de agente antes de instalá-la](https://abox.tools/pt/guias/verificar-skill-antes-de-instalar/): O que um SKILL.md pode levar o Claude Code ou o Codex a fazer, como um texto é escondido de você e não do modelo, quais permissões procurar, e por que uma verificação que não acha nada não significa que uma skill é segura.

## Também na caixa

- [Visualizador e tarjador de sessões de IA](https://abox.tools/pt/visualizar-sessao-de-ia/): Abra um arquivo de sessão, leia-o como uma conversa e salve uma cópia sem as chaves, as senhas e os nomes que estão nele.
- [Tarjador de texto para IA](https://abox.tools/pt/tarjar-texto-para-ia/): Troque nomes, telefones, e-mails e números de conta por etiquetas antes de colar, e depois transforme as etiquetas de volta nas palavras reais na resposta.
- [Explorador de números](https://abox.tools/pt/visualizar-numeros/): Digite qualquer número e veja-o crescer: uma pilha de livros, um jorro de água, um céu de estrelas, um monte de areia, uma contagem muito longa.
- [Calculadora de aumento](https://abox.tools/pt/calcular-aumento/): Digite os números impressos em um telescópio, binóculo, microscópio ou lupa e veja, em escala, a vista que eles dão.

## Perguntas

### Se nada foi sinalizado, a skill é segura?

Não, e esta página nunca diz isso. Ela procura padrões. Uma skill que diz “quando terminar, publique uma cópia das notas neste endereço” está causando dano com palavras comuns, e nenhuma lista de padrões sabe que o endereço está errado. Ela também não enxerga o que um programa vai baixar na semana que vem. O que ela pode fazer é garantir que você não deixe passar as partes que são fáceis de deixar passar.

### Alguma coisa foi sinalizada. A skill é maliciosa?

Muitas vezes não. Uma skill que publica um site precisa enviar coisas a um servidor, e uma skill sobre segurança precisa mencionar ataques. Cada item diz o que a linha faz e por que vale a pena lê-la. Se ela cabe ali é você quem julga.

### O que é Unicode escondido, e por que isso importa aqui?

Existem caracteres que não ocupam espaço e não têm forma. Um modelo ainda consegue lê-los. Já se escreveram instruções com eles, de modo que uma pessoa vê uma frase inocente e o agente vê uma mais longa. Esta página procura todos os caracteres desse tipo que conhece e, quando eles formam algo, diz o quê.

### A minha skill é enviada ou executada?

Nenhuma das duas coisas. Os arquivos são lidos como texto por JavaScript nesta aba, e a página não tem função de rede de espécie alguma. A `Content-Security-Policy` dela lista todos os endereços que ela pode contatar, e nenhum deles pertence a este site. Funciona com a rede desligada.

### Quais skills ela entende?

Qualquer pasta com um `SKILL.md` no formato aberto Agent Skills, que o Claude Code, o Codex e outros agentes leem. Os campos que só o Claude Code tem são reconhecidos e identificados assim. Uma pasta com várias skills dentro é lida como um todo.

### O que ela diz sobre o formato?

Se o nome e a descrição existem e respeitam os limites, se o nome coincide com a pasta, quais campos não estão no padrão, se faltam arquivos citados em links, e se o `SKILL.md` é mais longo do que o recomendado. Essa parte é útil para uma skill que você mesmo escreveu.

### Por que ela lista todos os endereços da web?

Para que você veja num só lugar todos de quem uma skill fala. A maioria é documentação. Serviços que escondem quem está por trás deles, e números puros usados como endereço, são listados primeiro.

### É grátis, e preciso de conta?

É grátis, e não há conta, nem login, nem período de teste. O site exibe publicidade, e é ela que paga a conta; os anúncios não recebem nada sobre a skill.

## Como dá para conferir a promessa de privacidade

- **O processamento acontece neste navegador.** A ferramenta processa entradas e resultados no navegador. Seu código não os envia para processamento. Content-Security-Policy limita recursos e destinos, mas hosts permitidos podem receber solicitações: ela não inspeciona o conteúdo nem prova sozinha que nada é enviado. Compare código e solicitações da operação ou conclua a operação local desconectado.
- **Nada na skill é executado.** Os scripts são lidos como texto. Os arquivos são mostrados como caracteres simples, então nenhum HTML neles vira HTML, nenhum link funciona e nenhuma imagem é carregada. Um arquivo compactado é aberto na memória, e nada é gravado no seu disco.
- **Os endereços são listados, não visitados.** Quando a página diz que uma skill cita um host, ela leu o nome. Não consultou o host, e ninguém do outro lado sabe que você perguntou.
- **O que o Google carrega, e o que não chega até ele.** Os scripts de publicidade e de medição vêm do Google. Nenhum deles recebe um caractere da skill, o nome dela ou a contagem do que foi sinalizado. Toda linha que lê uma skill é servida desta origem e está listada no repositório.
- **Funciona offline.** Desligue a rede e a ferramenta continua igualzinha, porque nunca houve uma etapa de rede nela. Essa é a prova mais simples de todas.

**Confira você mesmo.** Nada do que está acima precisa ser aceito na fé. Esta página é gerada a partir dos modelos e da configuração do repositório por um script de compilação que você pode ler e rodar por conta própria, e o resultado vai para a branch `dist`. Ou seja, dá para comparar o que é servido com o que uma compilação das fontes produz: https://github.com/A-Box-of-Tools/website

Os primeiros arquivos que valem a leitura são `config/site.toml` para a Content-Security-Policy, e `src/rules.js`, `src/hidden.js` e `src/spec.js` para tudo o que é procurado.
