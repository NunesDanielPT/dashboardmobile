<div align="center">

# 📱 dashboardmobile

**Um telemóvel antigo, deitado na secretária, transformado num painel bonito para a casa, o servidor e o PC de jogos.**

Tudo se configura num painel de admin com editor visual. O telemóvel atualiza sozinho.

![Dashboard no tema macOS escuro](docs/imagens/dashboard.jpg)

</div>

---

## Índice

- [O que faz](#o-que-faz)
- [Como funciona](#como-funciona)
- [O que é preciso](#o-que-é-preciso)
- [Instalação rápida](#instalação-rápida)
- [Configurar cada coisa](#configurar-cada-coisa)
- [Portas e variáveis](#portas-e-variáveis)
- [O que fica guardado](#o-que-fica-guardado)
- [Atualizar](#atualizar)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Desenvolver](#desenvolver)
- [Problemas comuns](#problemas-comuns)
- [Segurança](#segurança)

---

## O que faz

### No telemóvel

| | |
|---|---|
| 🕒 **Relógio** | Toca para abrir um **globo 3D** com o dia e a noite em tempo real, onde estás, nascer e pôr do sol e horas no mundo |
| 🌦️ **Tempo** | Temperatura e estado agora; toca para a previsão das próximas horas e dos próximos 7 dias |
| 🌡️ **Sala** | Temperatura e humidade do sensor ESP32, com gráfico |
| 📅 **Agenda** | Próximos eventos do Google Calendar, iCloud ou Outlook; toca para o **mês inteiro** |
| 🖥️ **Servidor** | CPU, RAM, temperatura, rede, discos, stacks do Portainer, uptime e consumo |
| 🎮 **PC de jogos** | Carga e temperatura da GPU e do CPU, VRAM, consumo e um **botão para ligar o PC** (só liga, nunca desliga) |
| 🎵 **Música** | O que está a tocar no **Spotify** (PC, telemóvel ou coluna) ou na **coluna Sonos / IKEA Symfonisk**, com tocar, pausar, mudar de música e volume |
| 📹 **Câmaras** | Imagem em direto das câmaras de CCTV (RTSP); toca para ecrã inteiro |
| 📈 **Histórico** | Gráficos de qualquer valor (sala, servidor, PC, rede, exterior) de 1 hora a 30 dias |

Mais:
- páginas que se passam com **swipe para o lado**;
- o telemóvel **apaga o ecrã quando o PC desliga** e volta a acender quando liga;
- **recarrega sozinho** depois de cada atualização do servidor.

### No painel de admin

![Editor visual](docs/imagens/editor.jpg)

- **Editor visual:** vês o telemóvel ao vivo, **arrastas** os blocos, **puxas o canto** para mudar o tamanho e tocas num bloco para mudar a cor, o título e o tipo.
- **Tamanho de cada parte de um bloco**, à vez (por exemplo, no relógio: data, hora e saudação). O conteúdo **encaixa sozinho** e nada fica cortado.
- **14 temas prontos** e **os teus temas guardados**: Original, macOS claro, macOS escuro, Mosaico, Vidro aurora, Néon espacial, StandBy, Pastel, Terminal retro, Pôr do sol, Oceano, Synthwave, Claro e Cyberpunk.
- **Fundos animados** (aurora, estrelas, ondas, grelha retro, Matrix, wallpaper macOS), **opacidade** e **desfoque** dos blocos.
- IPs, localidade do tempo, calendários, câmaras, música, intervalos de atualização e dias de histórico.
- **Estado das ligações**: diz o que está a funcionar e, quando algo falha, porquê.

![Temas](docs/imagens/temas.jpg)

<table>
<tr>
<td><img src="docs/imagens/globo.jpg" alt="Globo com dia e noite"></td>
<td><img src="docs/imagens/calendario.jpg" alt="Calendário do mês"></td>
</tr>
<tr>
<td align="center">Tocar no relógio: globo com o dia e a noite</td>
<td align="center">Tocar na agenda: o mês inteiro</td>
</tr>
</table>

---

## Como funciona

```
                         ┌──────────────── servidor Ubuntu (Portainer) ────────────────┐
 ┌────────────────┐      │                                                             │
 │   Telemóvel    │◄────►│  dashboardmobile  (Node.js)                                  │
 │ app Android ou │  WS  │   ├─ /        dashboard                                      │
 │    browser     │      │   ├─ /admin   painel de admin (com password)                 │
 └───────┬────────┘      │   └─ junta os dados de todas as fontes:                      │
         │ vídeo         │        /proc e /sys ........ CPU, RAM, rede, discos           │
         ▼               │        socket do Docker .... stacks do Portainer              │
 ┌────────────────┐ RTSP │        Open-Meteo .......... tempo                            │
 │     go2rtc     │◄─────┤        ESP32 ............... temperatura e humidade da sala   │
 │   (câmaras)    │      │        LibreHardwareMonitor  PC de jogos                      │
 └────────────────┘      │        Spotify / Sonos ..... música                           │
                         │        links iCal .......... agenda                           │
                         │  dashboardmobile-wol  (envia o pacote que liga o PC)         │
                         │  mosquitto            (MQTT, opcional, para o sensor)        │
                         └─────────────────────────────────────────────────────────────┘
```

O telemóvel só mostra uma página web. Todo o trabalho é feito no servidor.

---

## O que é preciso

Não precisas de ter tudo: o que não estiver configurado aparece como “por configurar” ou “desligado”.

### Obrigatório

| Peça | Software / requisitos |
|---|---|
| **Servidor** | Linux (Ubuntu) com **Docker** e **Portainer**, e a rede Docker **`networksv2026`** |
| **Telemóvel** | Android 7 ou mais recente com a **[app do dashboard](https://github.com/NunesDanielPT/dashboardmobile/releases/latest/download/dashboardmobile.apk)** (ou só o Chrome) e um carregador |
| **Rede** | Telemóvel e servidor na mesma rede (ou VPN); o servidor com acesso à internet (tempo, calendários, Spotify) |

### Por funcionalidade

| Funcionalidade | Hardware | Software / contas | Guia |
|---|---|---|---|
| Sensor da sala | **ESP32** + sensor **DHT11**, **DHT22** ou **SHT31** (opcional: LCD 128x32 e display de 4 dígitos TM1650) | **Arduino IDE 2** com a placa *esp32 (Espressif)*; bibliotecas *DHT sensor library* + *Adafruit Unified Sensor* (ou *Adafruit SHT31*); *PubSubClient* só para MQTT | [docs/sensor-esp32.md](docs/sensor-esp32.md) |
| PC de jogos | PC Windows na mesma rede | **[LibreHardwareMonitor](https://github.com/LibreHardwareMonitor/LibreHardwareMonitor/releases)** com o servidor web ligado (porta 8085) e a porta aberta na firewall | [docs/pc-gaming.md](docs/pc-gaming.md) |
| Ligar o PC | PC ligado **por cabo** | **Wake-on-LAN** ativo na BIOS e no Windows; endereço MAC | [docs/ligar-pc.md](docs/ligar-pc.md) |
| Música (Spotify) | — | Conta **Spotify Premium** (para controlar; sem Premium só mostra) e uma app em **developer.spotify.com** | [docs/musica.md](docs/musica.md) |
| Música (coluna) | Coluna **Sonos** ou **IKEA Symfonisk** | Nada: fala com a coluna pela rede | [docs/musica.md](docs/musica.md) |
| Agenda | — | Link **iCal secreto** de cada calendário (Google, iCloud, Outlook) | [docs/calendario.md](docs/calendario.md) |
| Câmaras | Câmaras ou NVR com **RTSP** (ex.: Dahua) | Nada: o **go2rtc** já vem na stack | [docs/cameras.md](docs/cameras.md) |
| Tempo | — | Nada: usa o **Open-Meteo** (grátis, sem chave) | — |
| Telemóvel | — | App do dashboard (recomendado) ou Chrome / Fully Kiosk | [docs/app-android.md](docs/app-android.md) · [docs/telemovel.md](docs/telemovel.md) |

### O que corre dentro dos containers

Não tens de instalar nada disto à mão: a imagem Docker trata de tudo.

| Componente | Para quê |
|---|---|
| **Node.js 22** | backend e servidor web |
| `express`, `ws` | páginas, API e tempo real (WebSocket) |
| `mqtt` | sensor da sala em modo MQTT |
| `node-ical` | calendários (incluindo eventos repetidos) |
| `sonos` | coluna Sonos / Symfonisk |
| `d3`, `topojson-client`, `world-atlas` | globo e mapa do mundo (servidos localmente) |
| **eclipse-mosquitto** | broker MQTT (opcional) |
| **go2rtc** | converte o RTSP das câmaras para o browser |

---

## Instalação rápida

### 1. Rede Docker (só da primeira vez)

**No servidor (ubuntusv2026), terminal:**
```bash
docker network create networksv2026
```

### 2. Stack no Portainer

1. **Stacks → Add stack**, nome `dashboardmobile`.
2. **Repository**:
   - **Repository URL:** `https://github.com/NunesDanielPT/dashboardmobile`
   - **Reference:** `refs/heads/main`
   - **Compose path:** `docker-compose.yml`
3. **Environment variables:**

   | Nome | Valor |
   |---|---|
   | `ADMIN_PASSWORD` | uma password tua para o `/admin` |
   | `WOL_TOKEN` | um texto qualquer (protege o botão de ligar o PC) |
   | `DASHBOARD_PORTA` | `8290` (opcional; as outras portas estão em [Portas e variáveis](#portas-e-variáveis)) |

4. **Deploy the stack**. A primeira vez demora 1 a 3 minutos, porque constrói a imagem.

### 3. Admin

Abre `http://IP-DO-SERVIDOR:8290/admin` no PC. O utilizador pode ser qualquer um; a password é a do `ADMIN_PASSWORD`.

### 4. Telemóvel

Instala a **[app Android](https://github.com/NunesDanielPT/dashboardmobile/releases/latest/download/dashboardmobile.apk)** e mete o endereço `http://IP-DO-SERVIDOR:8290`. Também funciona no Chrome.

Guia completo: [docs/instalacao-servidor.md](docs/instalacao-servidor.md).

---

## Configurar cada coisa

| No admin | O que se configura |
|---|---|
| **Ecrã** | páginas, blocos (arrastar, tamanho, cor, título, tamanho de cada parte, alinhamento) |
| **Aparência** | os meus temas, temas prontos, letra, estilo dos blocos, opacidade, desfoque, fundo animado, grelha, proteção OLED |
| **Tempo** | localidade (com pesquisa) |
| **Sensor da sala** | modo HTTP (IP do ESP32) ou MQTT, limites de humidade |
| **Servidor** | nome, placa de rede, discos, mostrar containers soltos |
| **PC de jogos** | IP e porta do LibreHardwareMonitor, MAC para ligar o PC, apagar o ecrã quando o PC desliga |
| **Calendário** | links iCal |
| **Música** | fonte (automático, Spotify ou coluna), ligação ao Spotify, IP da coluna |
| **Câmaras** | endereço do go2rtc e links RTSP |
| **Intervalos e histórico** | de quanto em quanto tempo cada coisa atualiza, dias de histórico |
| **Estado das ligações** | o que está a funcionar e porquê quando não está |

Quando carregas em **Guardar** (ou **Ctrl+S**), o telemóvel atualiza logo.

---

## Portas e variáveis

### Portas no servidor

| Porta | Variável | Serviço |
|---|---|---|
| **8290** | `DASHBOARD_PORTA` | dashboard e admin |
| 8291 | `MQTT_PORTA` | Mosquitto (só para o sensor em modo MQTT) |
| 8292 | `GO2RTC_PORTA` | go2rtc: interface e vídeo das câmaras |
| 8293 | `RTSP_PORTA` | go2rtc: RTSP |
| 8294 | `WEBRTC_PORTA` | go2rtc: WebRTC (TCP e UDP) |
| 8295 | `WOL_PORTA` | ajudante de Wake-on-LAN (só aceita pedidos com o `WOL_TOKEN`) |

Se alguma já estiver ocupada no teu servidor, muda o número na variável da stack no Portainer e faz **Pull and redeploy**.

### Variáveis de ambiente

| Variável | Para quê | Padrão |
|---|---|---|
| `ADMIN_PASSWORD` | password do `/admin` | `mudaisto` (muda!) |
| `WOL_TOKEN` | segredo entre o dashboard e o ajudante de Wake-on-LAN | `troca-este-token` |
| `DASHBOARD_PORTA`, `MQTT_PORTA`, `GO2RTC_PORTA`, `RTSP_PORTA`, `WEBRTC_PORTA`, `WOL_PORTA` | portas no servidor (ver tabela acima) | `8290` a `8295` |
| `TZ` | fuso horário | `Europe/Lisbon` |

---

## O que fica guardado

Tudo fica no volume **`dashboardmobile_dashboard_dados`** (pasta `/dados` no container). Sobrevive a atualizações, reinícios e falhas de luz.

| Ficheiro | O que tem |
|---|---|
| `config.json` | toda a configuração do admin, incluindo os teus temas |
| `historico.json` | média por minuto de cada valor (7 dias por omissão, até 90) e as últimas leituras |
| `spotify.json` | ligação à conta Spotify |

Cópia de segurança:

**No servidor (ubuntusv2026), terminal:**
```bash
docker cp dashboardmobile:/dados ./dashboardmobile-backup
```

---

## Atualizar

No Portainer: **Stacks → dashboardmobile → Pull and redeploy**. Ao voltar a ligar-se, o telemóvel recarrega sozinho para a versão nova.

A **app Android** é construída automaticamente pelo GitHub Actions e publicada em **[Releases](https://github.com/NunesDanielPT/dashboardmobile/releases)**. Para a atualizar, instala o APK novo por cima.

---

## Estrutura do projeto

```
dashboardmobile/
├── docker-compose.yml        stack: dashboard + ajudante WoL + mosquitto + go2rtc
├── Dockerfile
├── .env.example
├── servidor/                 backend (Node.js)
│   ├── index.js              servidor web, WebSocket, API e agendamento das fontes
│   ├── config.js             configuração (/dados/config.json)
│   ├── historico.js          histórico (/dados/historico.json)
│   ├── wol-ajudante.js       ajudante de Wake-on-LAN (rede do servidor)
│   └── fontes/               uma fonte de dados por ficheiro
│       ├── sistema.js        CPU, RAM, rede, discos, temperatura, consumo
│       ├── docker.js         stacks do Portainer
│       ├── tempo.js          Open-Meteo
│       ├── sala.js           sensor ESP32 (HTTP ou MQTT)
│       ├── gaming.js         LibreHardwareMonitor
│       ├── spotify.js        Spotify Web API
│       ├── sonos.js          coluna Sonos / Symfonisk
│       ├── calendario.js     links iCal
│       ├── cameras.js        regista as câmaras no go2rtc
│       └── wol.js            pacote mágico para ligar o PC
├── publico/                  o que o browser carrega
│   ├── index.html            dashboard
│   ├── css/dashboard.css     mosaico, temas e pop-ups
│   ├── js/                   widgets, temas, grelha, fundos, globo, calendário, app
│   └── admin/                painel de admin e editor visual
├── android/                  app Android (APK em Releases)
├── esp32/
│   ├── relogio_sala/         relógio da sala: DHT11 + LCD + 4 dígitos + /dados
│   └── sensor_sala/          só sensor (SHT31/DHT22), HTTP e MQTT
└── docs/                     guias e imagens
```

Para criar widgets novos: [docs/widgets.md](docs/widgets.md).

---

## Desenvolver

Precisas do **Node.js 20 ou mais recente**.

**No teu computador (pasta do projeto):**
```bash
npm install
HOST_PROC=/proc HOST_SYS=/sys HOST_ROOT=/ ADMIN_PASSWORD=teste npm run dev
```

Abre `http://localhost:3000` (dashboard) e `http://localhost:3000/admin` (admin). Em Windows ou macOS, os dados do servidor (CPU, RAM…) não aparecem porque não há `/proc`; o resto funciona.

App Android (precisa do Android SDK e do JDK 17):
```bash
gradle -p android assembleRelease
```

---

## Problemas comuns

| Sintoma | O que fazer |
|---|---|
| `network networksv2026 … could not be found` | Cria a rede (passo 1 da instalação). |
| `pull access denied for dashboardmobile` | Atualiza para a versão mais recente do repositório (o compose já constrói a imagem localmente). |
| O telemóvel não mostra o mesmo que o admin | O admin avisa se o telemóvel estiver numa versão antiga. Recarrega a página ou abre e fecha a app. |
| Algo aparece “desligado” ou “sem dados” | Vê **Admin → Estado das ligações**: a mensagem diz o que falta. |
| O PC de jogos não aparece | LibreHardwareMonitor a correr como administrador, servidor web ligado e porta 8085 aberta: [docs/pc-gaming.md](docs/pc-gaming.md). |
| O botão não liga o PC | BIOS (ErP desativado, Wake on LAN), Windows (arranque rápido desligado) e cabo de rede: [docs/ligar-pc.md](docs/ligar-pc.md). |
| Spotify sem controlos | Precisa de Premium; vê a mensagem no Estado das ligações. |

Mais em cada guia da pasta [`docs/`](docs).

---

## Segurança

- O admin pede password (`ADMIN_PASSWORD`). Muda a padrão.
- O socket do Docker é montado **só para leitura**: o dashboard vê as stacks mas não mexe nelas.
- Os links RTSP, os links iCal e a ligação ao Spotify ficam **só no servidor** e nunca vão para o telemóvel.
- O botão do PC **só liga**, nunca desliga.
- Foi pensado para a **rede de casa** (ou pela VPN). Não abras estas portas para a internet.
