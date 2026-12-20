# Preparar o telemóvel

> **Recomendado:** usa a **app Android do dashboard** ([docs/app-android.md](app-android.md)). Faz tudo o que está neste guia (ecrã inteiro, ecrã sempre aceso, arrancar sozinha) e ainda apaga e acende o ecrã quando o PC desliga e liga, sem precisar da versão paga do Fully Kiosk. O resto deste guia serve para quem preferir o Fully Kiosk ou o browser.

## O que é preciso

- Um telemóvel Android (serve um antigo)
- Wi-Fi na mesma rede do servidor
- Um carregador e um suporte para o ter deitado
- A app **Fully Kiosk Browser** (gratuita; a versão Plus é paga mas não é precisa)

## 1. Instalar o Fully Kiosk Browser

- **Com Google Play:** procura “Fully Kiosk Browser”.
- **Sem Google Play (por exemplo, Huawei):** descarrega o APK em <https://www.fully-kiosk.com> → *Download*. Para instalar, aceita “Instalar apps de origem desconhecida” no browser que usaste.

## 2. Configurar

Abre a app e em **Settings**:

| Onde | Opção | Valor |
|---|---|---|
| Web Content Settings | Start URL | `http://IP-DO-SERVIDOR:8290` |
| Web Content Settings | Enable Pull to Refresh | desligado (para não recarregar com o swipe) |
| Device Management | Keep Screen On | ligado |
| Device Management | Screen Orientation | Landscape (deitado) |
| Device Management | Launch on Boot | ligado |
| Toolbars & Appearance | Show Status Bar / Navigation Bar | desligado (ecrã inteiro) |
| Screensaver / Scheduled Wake-up | Desligar o ecrã à noite | por exemplo das 01:00 às 07:30 |
| Power Settings | Brightness | um valor baixo à noite se a app deixar |

Depois carrega em **Reload Start URL**.

## Apagar o ecrã quando o PC desliga

Em **Admin → PC de jogos** podes ativar “Apagar o ecrã quando o PC desliga”. Num browser normal, o dashboard fica todo preto (num ecrã OLED gasta quase nada); tocar acorda-o e abre a página com o botão de ligar o PC.

Com o Fully Kiosk o ecrã desliga mesmo e volta a acender sozinho quando o PC liga. Para isso, em **Settings → Advanced Web Settings**, liga **Enable JavaScript Interface** (é uma função da versão Plus).

## 3. Cuidados com o telemóvel

- **Bateria:** ligado sempre à corrente, a bateria pode inchar com os anos. Se o telemóvel tiver um limite de carga (“carregamento inteligente” ou “proteger bateria”), ativa-o. Outra hipótese é ligá-lo a uma tomada inteligente que corta a corrente quando chega aos 80%.
- **Ecrã OLED:** para não ficar marcado, deixa ativa a **Proteção do ecrã OLED** no admin (mexe tudo uns píxeis a cada minuto), usa fundos animados e desliga o ecrã durante a noite.
- **Atualizações do sistema:** desliga as atualizações automáticas para o telemóvel não reiniciar sozinho a meio do dia.

## Sem o Fully Kiosk (Chrome ou browser do telemóvel)

- **Ao primeiro toque**, o dashboard passa sozinho para ecrã inteiro. Se sair, toca no ícone de ecrã inteiro no canto inferior esquerdo.
- Para abrir **sempre** sem barras, instala-o como app: no Chrome, três pontos → **Adicionar ao ecrã principal** (ou **Instalar app**). Depois abre-o pelo ícone “Dashboard” no ecrã principal.
- Se o ecrã ficar baixo (com as barras visíveis), a disposição encolhe para caber tudo.
