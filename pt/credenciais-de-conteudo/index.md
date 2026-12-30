# Verificador de Credenciais de Conteúdo

Leia o registro assinado que algumas imagens carregam: quem assinou, se foi usada IA e se algo mudou desde então. A sua imagem fica no seu dispositivo.

> Confira as Credenciais de Conteúdo (Content Credentials) de uma imagem no navegador: quem assinou, se o registro diz que foi feita por IA e se mudou desde então. Verifica a assinatura com a lista de confiança da C2PA. Sem envio.

Esta é uma ferramenta interativa de navegador em https://abox.tools/pt/credenciais-de-conteudo/. Os arquivos são processados no dispositivo que executa esse navegador. Compartilhamento deliberado e funções opcionais de rede são explicados na página. A seguir está sua explicação escrita; abra o endereço para usá-la.

## Seus arquivos de imagem são **processados no navegador**. Sem envio para processamento.

A imagem é lida e a assinatura dela é verificada nesta aba, pela biblioteca do próprio projeto C2PA. A lista de signatários aprovados faz parte da página, então ninguém é consultado sobre a sua imagem. A biblioteca tem uns 4,5 MB e só é carregada quando uma imagem tem credenciais a verificar.

- ✗ Sem envio
- ✗ Sem palpites
- ✗ Sem conta
- ✓ Verifica a assinatura
- ✓ Código aberto

## Como verificar as Credenciais de Conteúdo de uma imagem

1. **Consiga o arquivo original.** Peça o arquivo em si, ou baixe-o de onde ele foi publicado primeiro. Uma captura de tela nunca tem credenciais.
2. **Arraste-o para a página.** JPEG, PNG, WebP, AVIF, HEIC, TIFF ou GIF.
3. **Leia a resposta, e depois quem assinou.** Um registro vale tanto quanto quem o assinou. A página diz se quem assinou está na lista de confiança da C2PA.
4. **Acompanhe o histórico.** Cada programa que assinou a imagem aparece com o que diz ter feito, do mais antigo para o mais novo.

## A versão longa

[Como saber se uma imagem foi feita com IA](https://abox.tools/pt/guias/como-saber-se-uma-imagem-foi-feita-com-ia/): O que tentar, em que ordem, e quanto vale cada resposta: Credenciais de Conteúdo, notas deixadas no arquivo, achar a primeira cópia, e por que a porcentagem de um detector de IA não é prova.

## Também na caixa

- [Visualizador DICOM](https://abox.tools/pt/visualizador-dicom/): Tomografia, ressonância, raio X e ultrassom, com a janela, o cabeçalho e as medidas.
- [Imagem para ICO](https://abox.tools/pt/criar-favicon/): Uma imagem entra. Sai todo tamanho que um navegador, o Windows ou um Mac pede.
- [Imagem para data URI](https://abox.tools/pt/imagem-para-base64/): A imagem inteira como uma linha de texto. Cole direto no CSS ou no HTML.
- [SVG para imagem](https://abox.tools/pt/svg-para-png/): Diga o tamanho. Um vetor não tem tamanho próprio a perder.

## Perguntas

### Isto consegue me dizer se uma imagem foi feita com IA?

Só se o arquivo disser. Alguns geradores de IA assinam as suas imagens e escrevem no registro que elas foram feitas por IA, e esta página lê isso. Se o arquivo não diz nada, esta página não sabe, e avisa você. Ela não olha a imagem para dar um palpite.

### O que são Credenciais de Conteúdo?

Em inglês, Content Credentials: um registro assinado dentro de um arquivo, feito num padrão aberto chamado C2PA. Ele diz qual programa fez a imagem, o que foi feito com ela e quem a assinou. Se a imagem for alterada depois, a assinatura deixa de corresponder, e dá para ver isso.

### Por que a minha imagem de IA não mostra credenciais?

Muitos geradores não acrescentam nenhuma. Nas imagens dos que acrescentam, elas se perdem com facilidade: uma captura de tela não tem nenhuma, e muitos sites e apps de conversa criam um arquivo novo, menor, e as deixam de fora. Tente com o arquivo tal como você o baixou na primeira vez.

### O que quer dizer quem assinou não estar na lista?

A imagem não mudou desde que foi assinada, mas ninguém atestou quem é essa pessoa ou empresa. Qualquer um pode fazer um certificado com o nome que quiser. Também pode ser uma empresa de verdade cujas imagens mais antigas foram assinadas antes de esta lista existir.

### Credenciais de Conteúdo podem ser falsificadas?

O registro não pode ser alterado sem quebrar a assinatura. Mas pode ser removido, e quem assina pode escrever algo que não é verdade. Alguém também pode fotografar uma tela com uma câmera que assina as suas imagens. Um registro válido mostra quem está dizendo algo. Acreditar ou não é com você.

### Ele encontra marcas-d'água invisíveis, como o SynthID?

Não. Essas ficam escondidas na própria imagem, e só a empresa que as criou consegue procurá-las. Esta página lê o registro que é guardado ao lado da imagem.

### Ele encontra outros sinais de IA?

Dois, quando não há credenciais: uma nota padronizada que diz que foi usada IA, e as configurações que os programas de Stable Diffusion salvam num PNG. Nenhum dos dois é assinado, por isso a página diz “provavelmente”.

### A minha imagem é enviada?

Não. Ela é lida e verificada nesta aba. A página carrega o seu próprio verificador e a sua lista de confiança, e não envia nada. É também por isso que ela não pergunta se um certificado foi revogado desde então.

## Como dá para conferir a promessa de privacidade

- **O processamento acontece neste navegador.** A ferramenta processa entradas e resultados no navegador. Seu código não os envia para processamento. Content-Security-Policy limita recursos e destinos, mas hosts permitidos podem receber solicitações: ela não inspeciona o conteúdo nem prova sozinha que nada é enviado. Compare código e solicitações da operação ou conclua a operação local desconectado.
- **Ninguém fica sabendo qual imagem você verificou.** Alguns registros ficam guardados online, e um certificado pode ser consultado na empresa que o emitiu. Qualquer uma das duas coisas contaria a alguém que você tem esta imagem. Esta página não faz nenhuma delas, e avisa quando isso deixa algo sem verificar.
- **O que o Google carrega, e o que não chega até ele.** Os scripts de publicidade e de medição vêm do Google. Nenhum deles recebe a sua imagem, o nome dela ou o que o registro dela diz. Toda linha que lê uma imagem é servida desta origem e está listada no repositório.
- **Funciona offline, depois da primeira verificação.** O verificador é carregado na primeira vez que uma imagem tem credenciais, e depois o seu navegador o guarda. Daí em diante você pode desconectar e verificar mais imagens. Depois de uma atualização desta página, ele é carregado mais uma vez.

**Confira você mesmo.** Nada do que está acima precisa ser aceito na fé. Esta página é gerada a partir dos modelos e da configuração do repositório por um script de compilação que você pode ler e rodar por conta própria, e o resultado vai para a branch `dist`. Ou seja, dá para comparar o que é servido com o que uma compilação das fontes produz: https://github.com/A-Box-of-Tools/website

Os primeiros arquivos que valem a leitura são `config/site.toml` para a Content-Security-Policy, `src/verify.js` para como a biblioteca é carregada e o que ela pode fazer, e `src/story.js` para como o relatório dela vira a resposta que você lê.
