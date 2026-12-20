# App Android do dashboard

Uma app pequena, feita para este projeto, que substitui o Fully Kiosk:

- abre o dashboard em **ecrã inteiro**, deitado, sem barras;
- mantém o **ecrã sempre aceso**;
- quando o PC de jogos desliga, **apaga o ecrã** e volta a **acendê-lo sozinho** quando o PC liga;
- pode **arrancar sozinha** quando o telemóvel liga;
- se o servidor não responder, mostra um aviso e tenta de novo a cada 5 segundos.

O código está em `android/`. O APK é construído automaticamente pelo GitHub Actions sempre que essa pasta muda e fica publicado em **Releases**.

## 1. Instalar

**No telemóvel:**

1. Abre no browser:
   <https://github.com/NunesDanielPT/dashboardmobile/releases/latest/download/dashboardmobile.apk>
2. Abre o ficheiro descarregado. O Android pede para permitir instalar apps desta origem: aceita para o browser que usaste.
3. Instala e abre a app **Dashboard**.
4. Na primeira vez aparece a janela de definições: confirma o endereço do servidor (por exemplo `http://192.168.0.221:8290`) e carrega em **Guardar**.

Para atualizar, descarrega o APK novo do mesmo link e instala por cima. As definições mantêm-se.

## 2. Definições da app

Para as abrir: **toca 5 vezes seguidas no canto superior esquerdo do ecrã**.

| Opção | Para quê |
|---|---|
| Endereço do dashboard | IP do servidor e porta, ex.: `http://192.168.0.221:8290` |
| Escurecer | Quando o PC desliga, a página fica preta e o brilho vai ao mínimo. É o modo mais fiável: tocar no ecrã acorda logo e, quando o PC liga, acende sozinho. |
| Bloquear o telemóvel | Bloqueia mesmo o telemóvel (como o botão de desligar) e volta a acender o ecrã quando o PC liga. Precisa da **autorização de bloqueio**. |
| Dar autorização de bloqueio | Pede ao Android a permissão de administrador só para bloquear o ecrã. |
| Arrancar sozinha | Abre as definições de “App inicial”: escolhe **Dashboard** para ela abrir quando o telemóvel liga e quando carregas no botão de início. |

Depois, no **admin do dashboard → PC de jogos**, ativa “Apagar o ecrã quando o PC desliga”.

## 3. Huawei / EMUI: não deixar o sistema fechar a app

Os telemóveis Huawei fecham apps em segundo plano para poupar bateria. Para o modo “Bloquear” funcionar bem:

**No telemóvel:**

1. **Definições → Bateria → Arranque de apps** → **Dashboard** → desliga “Gerir automaticamente” e liga as três opções (arranque automático, arranque secundário, executar em segundo plano).
2. **Definições → Apps → Dashboard → Bateria** → **Ignorar otimizações** (ou “Não otimizar”), se existir.

## 4. Desinstalar

Se deste a autorização de bloqueio, primeiro retira-a:
**Definições → Segurança → Mais definições → Administradores do dispositivo** (o caminho varia) → desliga **Dashboard**. Depois desinstala normalmente.

Se a tiveres escolhido como app inicial, escolhe outra em **Definições → Apps → Apps predefinidas → App inicial**.

## Para quem mexe no código

- Projeto Android em Java, sem bibliotecas externas: `android/app/src/main/java/pt/nunesdaniel/dashboardmobile/`.
- A página fala com a app através de `window.DashApp`: `turnScreenOff()`, `turnScreenOn()`, `ecraApagado()`, `abrirDefinicoes()`.
- Construir localmente (precisa do Android SDK e do JDK 17):
  ```bash
  gradle -p android assembleRelease
  ```
- O APK é assinado com a chave `android/app/dashboardmobile.keystore` (só desta app pessoal), para que cada versão nova instale por cima da anterior.
