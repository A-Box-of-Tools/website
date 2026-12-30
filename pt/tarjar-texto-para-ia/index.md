# Tarjador de texto para IA

Troque nomes, telefones, e-mails e números de conta por etiquetas antes de colar, e depois transforme as etiquetas de volta nas palavras reais na resposta.

> Troque nomes, telefones, e-mails, endereços e números de conta por etiquetas como [NAME_1] antes de colar um texto no ChatGPT, no Claude ou no DeepSeek, e depois cole a resposta para recuperar as palavras reais. Roda no seu navegador, sem envio.

Esta é uma ferramenta interativa de navegador em https://abox.tools/pt/tarjar-texto-para-ia/. Os arquivos são processados no dispositivo que executa esse navegador. Compartilhamento deliberado e funções opcionais de rede são explicados na página. A seguir está sua explicação escrita; abra o endereço para usá-la.

## Seus textos são **processados no navegador**. Sem envio para processamento.

O objetivo desta página é impedir que um nome chegue ao servidor de outra pessoa, então seria uma piada de mau gosto se ela mandasse um para o nosso. O seu texto é examinado por JavaScript nesta aba. Não há função de rede nela, não há modelo por trás dela, e nenhuma cópia é guardada quando você a fecha.

- ✗ Sem envio
- ✗ Sem conta
- ✗ Nenhum modelo envolvido
- ✓ Funciona offline
- ✓ Código aberto

## Como usar o ChatGPT sem entregar os dados de ninguém

1. **Cole o seu texto.** Um e-mail, uma cláusula de contrato, um chamado de suporte, uma linha de planilha. Ou arraste um arquivo de texto.
2. **Confira a lista e leia o texto limpo.** De início, tudo o que foi encontrado é substituído. Desmarque o que a IA precisa saber e acrescente o que escapou: digite, ou selecione no texto limpo.
3. **Copie para a IA.** Uma linha no fim pede ao modelo que deixe as etiquetas como estão. Mantenha esta aba aberta.
4. **Cole a resposta de volta.** As etiquetas viram as palavras reais de novo, cada uma destacada para você ver o que foi posto onde. Para uma segunda pergunta, mude o texto lá em cima: a mesma pessoa mantém a mesma etiqueta.

## A versão longa

[Como colar um texto numa IA sem entregar os nomes](https://abox.tools/pt/guias/colar-texto-na-ia-sem-nomes/): Como trocar nomes, telefones e números de conta por etiquetas antes de perguntar ao ChatGPT, ao Claude ou ao DeepSeek, como receber as palavras reais de volta na resposta, e o que uma ferramenta não consegue tirar por você.

## Também na caixa

- [Explorador de números](https://abox.tools/pt/visualizar-numeros/): Digite qualquer número e veja-o crescer: uma pilha de livros, um jorro de água, um céu de estrelas, um monte de areia, uma contagem muito longa.
- [Calculadora de aumento](https://abox.tools/pt/calcular-aumento/): Digite os números impressos em um telescópio, binóculo, microscópio ou lupa e veja, em escala, a vista que eles dão.
- [Formatador de JSON](https://abox.tools/pt/formatar-json/): JSON, XML, HTML, CSS e YAML, formatados ou convertidos. Nada é colado no servidor de ninguém.
- [Conversor de YAML para JSON](https://abox.tools/pt/converter-yaml-para-json/): Os dois sentidos, e ele diz o que cada um custa. Nada disso é colado no servidor de outra pessoa.

## Perguntas

### O meu texto é enviado para algum lugar?

Não. Ele é examinado por JavaScript nesta aba, e a página não tem função de rede de espécie alguma. A `Content-Security-Policy` dela lista todos os endereços que ela pode contatar, e nenhum deles pertence a este site. Desconecte da internet e ela continua funcionando.

### Ela encontra todos os nomes?

Não. Ela procura padrões, e nada nas letras de um nome diz que ele é um nome. Ela encontra um nome depois de um título, de uma saudação, de uma assinatura ou de um rótulo como `Name:`, e em chinês depois de palavras como 姓名 ou antes de 先生. Essas pistas existem só em inglês e em chinês. Em qualquer outro idioma, inclusive em português, os nomes e os endereços escapam, então acrescente-os você. Um nome no meio de uma frase costuma escapar. Números com formato fixo, como cartões, contas bancárias e documentos de identidade, e também endereços de e-mail, são encontrados com muito mais segurança. Leia o texto limpo antes de copiá-lo.

### Por que etiquetas, e não simplesmente lacunas?

Porque o modelo precisa saber quem é quem. Se uma carta fala de um inquilino e de um proprietário, duas lacunas fazem deles uma pessoa só, enquanto `[NAME_1]` e `[NAME_2]` os mantêm separados. As etiquetas também são o que permite converter a resposta de volta.

### E se a IA alterar uma etiqueta?

Os modelos às vezes as deformam um pouco. Esta página reconhece uma etiqueta sem os colchetes, com colchetes chineses, em minúsculas ou com uma barra invertida antes do sublinhado. Se a resposta trouxer uma etiqueta que nunca foi distribuída, a página avisa e a deixa como está.

### Posso fazer uma segunda pergunta sobre as mesmas pessoas?

Pode. Mude o texto no passo 1. Um valor que já foi copiado uma vez mantém a sua etiqueta até você fechar a aba ou apertar Recomeçar, e é encontrado no texto novo onde quer que esteja.

### E se eu fechar a aba antes de a resposta chegar?

As etiquetas se perdem, a menos que você as tenha salvado. Embaixo da resposta há um botão que as grava num arquivo, e outro que abre o arquivo de novo. Esse arquivo contém tudo o que você tirou, então trate-o como o original.

### Depois disso o texto é anônimo?

Não necessariamente. “O prefeito de uma cidade pequena que renunciou em maio” é uma única pessoa, sem nenhum nome na frase. Esta página tira dados; se o que sobra ainda aponta para alguém é um julgamento que cabe a você e, num trabalho sujeito a uma política ou a uma lei, a quem responde por ela.

### É grátis, e preciso de conta?

É grátis, e não há conta, nem login, nem período de teste. O site exibe publicidade, e é ela que paga a conta; os anúncios não recebem nada sobre o seu texto.

## Como dá para conferir a promessa de privacidade

- **O processamento acontece neste navegador.** A ferramenta processa entradas e resultados no navegador. Seu código não os envia para processamento. Content-Security-Policy limita recursos e destinos, mas hosts permitidos podem receber solicitações: ela não inspeciona o conteúdo nem prova sozinha que nada é enviado. Compare código e solicitações da operação ou conclua a operação local desconectado.
- **A lista de quem é quem nunca sai da aba.** Qual etiqueta representa qual pessoa fica na memória, e fechar a aba apaga isso. A lista só é gravada se você apertar “Salvar as etiquetas”, e então só num arquivo no seu próprio disco.
- **O que você cola em outro lugar é com o outro lugar.** Esta página tira os dados. O que o serviço de IA faz com o texto que sobra é entre você e esse serviço, e uma história pode identificar alguém mesmo sem nenhum nome.
- **O que o Google carrega, e o que não chega até ele.** Os scripts de publicidade e de medição vêm do Google. Nenhum deles recebe um caractere do seu texto nem a contagem do que foi encontrado. Toda linha que lê o texto é servida desta origem e está listada no repositório.
- **Funciona offline.** Desligue a rede e a ferramenta continua igualzinha, porque nunca houve uma etapa de rede nela. Essa é a prova mais simples de todas.

**Confira você mesmo.** Nada do que está acima precisa ser aceito na fé. Esta página é gerada a partir dos modelos e da configuração do repositório por um script de compilação que você pode ler e rodar por conta própria, e o resultado vai para a branch `dist`. Ou seja, dá para comparar o que é servido com o que uma compilação das fontes produz: https://github.com/A-Box-of-Tools/website

Os primeiros arquivos que valem a leitura são `config/site.toml` para a Content-Security-Policy, `src/labels.js` para como uma etiqueta é distribuída e como a resposta recebe as suas palavras de volta, e `src/shared/sensitive-text.js` para os padrões em si.
