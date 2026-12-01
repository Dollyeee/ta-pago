<div align="center">

<img src="docs/assets/icone.png" width="88" alt="">

# Tá Pago

**Desafios de treino com a galera. Treinou? Posta. Não treinou? Vai ser cobrado.**<br>
Pague o treino com foto, suba no ranking ao vivo e cobre quem ainda tá devendo o treino de hoje.

[![Baixar para Android](https://img.shields.io/github/v/release/Dollyeee/ta-pago?label=Baixar%20para%20Android&style=for-the-badge&color=9d4dff)](https://github.com/Dollyeee/ta-pago/releases/latest)
[![Abrir no iPhone](https://img.shields.io/badge/iPhone-Abrir%20o%20web%20app-c7a4ff?style=for-the-badge)](https://dollyeee.github.io/ta-pago/app/)

[English](README.md) · Português · [Site](https://dollyeee.github.io/ta-pago/)

<img src="docs/img/telas.png" width="900" alt="Telas do Tá Pago: o início com o cartão de hoje e a semana, um desafio com a barra de hoje e o pódio, o feed com fotos dos treinos e o chat do desafio">

</div>

## O que ele faz

- **Desafios com a galera.** Você escolhe a duração e como pontua (dias treinados, treinos ou minutos). O convite é um link que abre o app já entrando no desafio (o código de 6 letras continua valendo).
- **Pague o treino** com foto da câmera ou da galeria, a atividade e quanto tempo durou. O mesmo treino vale em todos os desafios em que você está. Também dá pra importar do relógio, do Google Fit ou do Samsung Health pelo Health Connect.
- **Ranking ao vivo** com pódio, que atualiza no celular de todo mundo assim que alguém posta. No fim do desafio: o resultado, quem paga a aposta, o resumo pra mandar no grupo e o botão de **revanche**.
- **Barra de hoje:** mostra quem já pagou o treino do dia e quem tá devendo. Toque em quem tá devendo pra **cobrar**: a pessoa recebe uma notificação e a cobrança aparece no chat.
- **Regras e aposta:** tempo mínimo de treino pra contar, no máximo um treino por dia e uma aposta do tipo *"quem perder paga o açaí da galera"*.
- **Feed, reações, comentários e chat** em cada desafio, tudo em tempo real.
- **Notificações** quando um amigo posta, comenta no seu treino, escreve no chat ou te cobra (cada cobrança vem com uma frase sorteada), um lembrete às 20h se você ainda não treinou e o resumo da semana no domingo, com o caloteiro da semana.
- **Uma folga por semana** que não quebra a sequência, e ninguém pode te cobrar nesse dia.
- **Perfil e conquistas:** sequência de dias, mapa das últimas 10 semanas, 11 conquistas pra desbloquear e o perfil dos amigos.
- **13 temas**, 7 deles com fonte própria nos títulos.
- **Se atualiza sozinho:** telas novas e correções chegam sem reinstalar.

<div align="center">
<img src="docs/img/hoje.png" width="820" alt="A barra de hoje: Bia, Rafa e Duda já pagaram o treino, o Léo tá devendo; no chat, a Bia cobrando o Léo">
</div>

## Como começar

1. **Baixe** o `TaPago-x.y.z.apk` em [Releases](https://github.com/Dollyeee/ta-pago/releases/latest) pelo celular Android, ou mande o link no WhatsApp.
   > Como o app não está na Play Store, o Android pede pra permitir instalar apps pelo navegador ou pelo WhatsApp. Permita uma vez e toque em **Instalar**.

   **No iPhone:** abra [dollyeee.github.io/ta-pago/app](https://dollyeee.github.io/ta-pago/app/) no Safari, toque em **Compartilhar › Adicionar à Tela de Início** e abra pelo ícone novo.
2. **Crie sua conta** com nome, email e senha.
3. **Crie um desafio** e mande o código, ou entre num com o código que um amigo te mandou.
4. Toda vez que treinar, toque em **Pagar o treino**. Pronto: tá pago.

## Temas

Vá em **Perfil › Tema** e escolha. Muda na hora e só no seu celular: cada amigo usa o que quiser. O padrão é o **Cyberpunk**.

<div align="center">
<img src="docs/img/temas.png" width="820" alt="O mesmo desafio nos temas Lava, Retrô, Ouro, Menta e Floresta">
</div>

## Dúvidas

<details>
<summary><b>É de graça?</b></summary>

É. É um app feito pra um grupo de amigos, sem anúncio e sem nada pra comprar.
</details>

<details>
<summary><b>Funciona no iPhone?</b></summary>

Funciona, como web app: abra [dollyeee.github.io/ta-pago/app](https://dollyeee.github.io/ta-pago/app/) no Safari e toque em **Compartilhar › Adicionar à Tela de Início**. Ele abre em tela cheia, recebe notificação (iOS 16.4 ou mais novo) e usa a mesma conta do Android. Só a importação do relógio é exclusiva do Android. No computador ele também abre em qualquer navegador.
</details>

<details>
<summary><b>É seguro instalar um APK fora da Play Store?</b></summary>

O APK é gerado na nuvem da Expo direto do código deste repositório e assinado sempre com a mesma chave. O Android só pede permissão porque ele não veio da Play Store.
</details>

<details>
<summary><b>Quem vê meus treinos e fotos?</b></summary>

Só quem está nos mesmos desafios que você. Cada amigo só enxerga o que é dos desafios em que entrou, e quem garante isso são as regras do banco, não o app.
</details>

<details>
<summary><b>As notificações não chegam.</b></summary>

Confira **Perfil › Notificações** e permita as notificações do Tá Pago nas configurações do celular. Alguns celulares fecham apps em segundo plano pra economizar bateria; desligar isso pro Tá Pago ajuda.
</details>

<details>
<summary><b>Esqueci minha senha.</b></summary>

Na tela de login, toque em **Esqueci minha senha**. Chega um código de 6 dígitos no email; digite ele com a senha nova e pronto.
</details>

## Como funciona

O app é feito com Expo (React Native) e Expo Router. O backend é o Supabase: Postgres com regras de acesso por linha decidindo quem vê o quê, Realtime pra atualizar todos os celulares, Storage pras fotos e Auth pras contas. Quem manda as notificações é o próprio banco, com gatilhos que chamam o serviço de push da Expo (Firebase Cloud Messaging no Android) e uma tarefa agendada pro lembrete das 20h. O APK é gerado pelo EAS Build e as atualizações chegam pelo EAS Update. A versão de iPhone é o mesmo código exportado pra web, hospedado no GitHub Pages, com notificações por Web Push enviadas por uma Edge Function do Supabase.

Tudo em detalhe, e como montar o seu próprio backend e gerar o app, está no [LEIA-ME](LEIA-ME.md). O que mudou em cada versão fica em [Releases](https://github.com/Dollyeee/ta-pago/releases).
