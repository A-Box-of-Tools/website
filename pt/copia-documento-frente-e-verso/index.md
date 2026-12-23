# Cópia de documento

Os dois lados do cartão, numa folha só, no tamanho real.

> Ponha os dois lados de um RG, uma CNH ou outro documento de identidade numa página A4 ou Letter no tamanho real, ou numa só imagem. O cartão é encontrado, endireitado e recortado no seu navegador: nada é enviado.

Esta é uma ferramenta interativa de navegador em https://abox.tools/pt/copia-documento-frente-e-verso/. Os arquivos são processados no dispositivo que executa esse navegador. Compartilhamento deliberado e funções opcionais de rede são explicados na página. A seguir está sua explicação escrita; abra o endereço para usá-la.

## Seus cartões são **processados no navegador**. Sem envio para processamento.

As duas fotos são decodificadas, endireitadas, dispostas e escritas na cópia pelo seu próprio navegador, com aritmética e os codecs que ele já traz. Esta ferramenta não tem função de rede de espécie alguma — nada a buscar, nada a enviar, nem mesmo uma passagem para outra ferramenta — porque o que ela recebe é um documento de identidade, e uma cópia de um é tudo de que alguém precisa para se passar por você.

- ✗ Sem envio
- ✗ Sem conta
- ✗ Sem marca-d'água nossa
- ✓ Funciona offline
- ✓ Código aberto

## Como copiar os dois lados de um documento de identidade numa página

1. **Fotografe os dois lados.** Ponha o cartão sobre algo mais escuro ou mais claro do que ele, segure o celular por cima de modo que o cartão inteiro caiba no enquadramento, e preencha o enquadramento o quanto puder. Incline um pouco se a luz refletir no cartão: um reflexo esconde o que está embaixo dele, e nada depois consegue trazer isso de volta.
2. **Acrescente as duas fotos.** Arraste as duas de uma vez e a primeira é tomada como a frente, ou use o botão de cada lado. “Trocar frente e verso” inverte as duas.
3. **Confira os cantos.** O cartão é encontrado em cada foto e contornado. Toque em qualquer ponto de uma foto e o canto mais próximo vem até o seu dedo, ou alcance um com `Tab` e mova-o com as setas. Os botões de girar põem um cartão na posição certa.
4. **Monte a cópia.** Escolha o papel — A4, Letter, ou nenhuma folha, para uma só imagem dos dois lados — e se os dois ficam um acima do outro ou lado a lado. Digite a finalidade da cópia para que ela seja escrita sobre o cartão, se quiser.
5. **Salve, e imprima em 100%.** O PDF é o arquivo para imprimir: ajuste a impressora para “tamanho real” ou 100%, e não para “ajustar à página”, e ponha o cartão sobre o papel para conferir. Um JPEG ou PNG é para enviar por um site ou por e-mail.

## A versão longa

[Como copiar a frente e o verso de um documento de identidade numa página](https://abox.tools/pt/guias/copiar-documento-frente-e-verso-em-uma-folha/): Alguém quer uma cópia do seu documento de identidade, frente e verso, numa página. Como fotografar os dois lados, levá-los a uma folha A4 ou Letter no tamanho real do cartão, imprimir sem que encolha, e marcar para que serve a cópia.

## Também na caixa

- [Extrair o áudio de um vídeo](https://abox.tools/pt/extrair-audio-de-video/): Arraste um vídeo e leve o som embora. A imagem nunca é decodificada, e nada é enviado.
- [Cortador de áudio](https://abox.tools/pt/cortar-audio/): Marque os trechos que valem enquanto toca. Eles voltam num arquivo só, cortado onde você disse.
- [Editor de áudio](https://abox.tools/pt/editar-audio/): Toque de trás para a frente, mude a velocidade, levante uma gravação baixa. Tudo aqui, no seu computador.
- [Juntar e dividir PDF](https://abox.tools/pt/juntar-pdf/): Páginas trocadas de lugar sem ida e volta a um servidor.

## Perguntas

### As fotos do meu documento são enviadas para algum lugar?

Não. As duas fotos são decodificadas, endireitadas, dispostas e escritas na cópia pelo seu próprio navegador, no seu próprio hardware. Esta ferramenta não tem função de rede de espécie alguma — nunca busca nada e nunca envia nada — e a `Content-Security-Policy` da página não a deixa abrir uma conexão nem para ler de volta o seu próprio resultado. Carregue a página uma vez, ative o modo avião, e ela continua funcionando.

### O cartão sai no tamanho certo quando eu imprimo?

Sim, se a impressora for ajustada para imprimir em 100%. O PDF põe cada lado exatamente no tamanho do cartão — 85,6 por 53,98 milímetros, para um cartão do tamanho de um cartão bancário — nas medidas do próprio arquivo, e não redimensionando a imagem de uma página. O que faz as cópias saírem pequenas é o “ajustar à página” ou o “reduzir para caber” da janela de impressão, que encolhe a folha inteira em alguns por cento; escolha “tamanho real” em vez disso, e ponha o cartão sobre a cópia impressa para conferir se os dois batem.

### Por que o cartão sai na forma certa, e não achatado?

Porque a forma não é medida na foto: é a do próprio cartão. Um cartão fotografado de viés parece mais curto na ponta distante, e uma ferramenta que recorta o retângulo que vê e o estica numa caixa produz um cartão visivelmente atarracado ou espichado. Aqui os quatro cantos são levados, por uma transformação de perspectiva, a um retângulo com exatamente as proporções do cartão, então toda linha que é reta no cartão é reta na cópia, e o cartão tem a sua própria forma qualquer que seja o ângulo em que foi fotografado.

### O que faz o “texto sobre o cartão”, e devo usá-lo?

Ele escreve o que você digitar em linhas inclinadas e repetidas sobre os dois lados, na tinta e na intensidade que você escolher. Em geral é para que serve a cópia e a data, como “Cópia apenas para a locação na Rua das Flores, 12 — março de 2027”. Ele é desenhado nos pixels antes de o arquivo ser salvo, então não pode ser removido da cópia como uma nota por cima de um PDF pode. Uma cópia de documento de identidade que diz para que foi entregue serve muito menos a quem quiser reaproveitá-la para outra coisa, e esse é o conselho que alguns governos dão para cópias de documentos de identidade. Mantenha-o leve o bastante para que o cartão por baixo continue legível.

### Os cantos que ele encontrou estão errados. E agora?

Arraste-os. Os cantos são uma posição de partida, e não uma decisão: cada lado é tirado de onde os seus quatro cantos terminarem. Toque em qualquer ponto da foto e o canto mais próximo salta para o seu dedo, e as setas movem o canto em foco um pixel por vez. O cartão é mais difícil de encontrar sobre uma superfície quase da mesma cor que ele, então um cartão branco sobre uma mesa branca é o motivo de sempre — ponha-o sobre algo mais escuro e tire a foto de novo, ou posicione você mesmo os cantos. Os cartões têm cantos arredondados: ponha cada canto onde as suas duas bordas retas se encontrariam.

### Com quais cartões ele funciona?

Com qualquer cartão cujos dois lados valha a pena copiar juntos. Quase todo documento de identidade, carteira de motorista, autorização de residência, carteirinha de plano de saúde, carteirinha de estudante e cartão de banco tem o mesmo tamanho — o tamanho ISO ID-1, de um cartão bancário — e é esse o padrão. O tamanho maior ID-2, de algumas carteiras de identidade mais antigas, também está lá, e a página de dados de um passaporte (ID-3) pode ir sozinha numa folha. Algumas carteiras de motorista são impressas na vertical, e não na horizontal; gire esse lado com os botões de girar e ele é disposto na vertical.

### Posso ter uma só imagem dos dois lados em vez de uma página?

Sim. Escolha “Sem folha — só os dois lados” como papel e JPEG ou PNG como arquivo, e a cópia é uma imagem só dos dois lados com uma borda branca estreita, que é o que quer um formulário on-line que pede os dois lados num único envio. A imagem registra a sua própria resolução, então um programa que imprime por ela imprime o cartão no tamanho real; muitos simplesmente ajustam a imagem ao papel, e é por isso que o PDF é o arquivo para imprimir.

### O download não faz nada. Por quê?

Geralmente porque a página está aberta dentro de outro app — um app de mensagens ou uma rede social — cujo navegador embutido não salva downloads. Abra a página no navegador do próprio celular e os mesmos passos salvam o arquivo. Ela não precisa de nada da rede depois de carregada, então ali também funciona offline.

### É grátis, e eu preciso de conta?

É grátis, e não há conta, nem login, nem teste, nem limite de cópias, nem marca-d'água nossa nelas — o único texto escrito sobre um cartão é o que você digitar. O site exibe publicidade, e é ela que o paga; os anúncios não recebem nada sobre o seu cartão.

## Como dá para conferir a promessa de privacidade

- **O processamento acontece neste navegador.** A ferramenta processa entradas e resultados no navegador. Seu código não os envia para processamento. Content-Security-Policy limita recursos e destinos, mas hosts permitidos podem receber solicitações: ela não inspeciona o conteúdo nem prova sozinha que nada é enviado. Compare código e solicitações da operação ou conclua a operação local desconectado.
- **Não há modelo algum, então não há nada a baixar.** Encontrar o cartão é feito com aritmética — o gradiente da foto, um voto para as linhas retas nela, e uma conferência do que está embaixo de cada lado do retângulo vencedor. É o localizador de cantos do Digitalizador de documentos, compartilhado com ele: sem pesos, sem runtime de inferência, sem nada buscado no primeiro uso — veja `src/shared/document-detect.js`.
- **A cópia não carrega nada das suas fotos além do cartão.** Cada lado é redesenhado a partir dos pixels, então a localização, a câmera e a hora que um celular grava numa foto não estão na cópia. O PDF registra o nome desta ferramenta e mais nada: sem data, sem autor, sem nome do computador — veja `src/document.js`.
- **O texto sobre o cartão está na imagem, e não por cima dela.** O que você digita é desenhado nos pixels de cada lado antes de o arquivo ser salvo, então não pode ser tirado da cópia como uma camada ou uma anotação num PDF pode — veja `src/card.js`.
- **Aqui nada busca nada, e funciona offline.** Não há `fetch`, não há `XMLHttpRequest` e não há `sendBeacon` em lugar algum de `src/`, e esta página não abre `connect-src` para nada. Desconecte da rede e a ferramenta continua a mesma — a prova que vale a pena fazer antes de fotografar um passaporte.

**Confira você mesmo.** Nada do que está acima precisa ser aceito na fé. Esta página é gerada a partir dos modelos e da configuração do repositório por um script de compilação que você pode ler e rodar por conta própria, e o resultado vai para a branch `dist`. Ou seja, dá para comparar o que é servido com o que uma compilação das fontes produz: https://github.com/A-Box-of-Tools/website

Os primeiros arquivos que valem a leitura são `config/site.toml` para a Content-Security-Policy, `src/shared/document-detect.js` para como o cartão é encontrado sem modelo algum, `src/layout.js` para onde cada lado vai no papel, `src/card.js` para os cantos e o texto escrito sobre o cartão, e `src/document.js` para o PDF.
