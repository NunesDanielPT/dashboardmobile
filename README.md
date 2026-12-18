# dashboardmobile

Um telemóvel antigo, deitado na secretária, transformado num dashboard bonito para casa.

Mostra, em páginas que se passam com swipe para o lado:

- **Casa**: relógio, tempo (toca para ver a previsão dos próximos 7 dias), temperatura e humidade da sala, próximos eventos
- **Servidor**: CPU, RAM, temperatura, rede, discos, stacks do Portainer, uptime e consumo
- **Gaming**: carga da GPU e do CPU, temperaturas, VRAM e consumo do PC de jogos, e um botão para **ligar o PC** pela rede (só liga, nunca desliga)
- **Música**: o que está a tocar na coluna Sonos / IKEA Symfonisk (incluindo o Spotify), com tocar, pausar, mudar de música e volume
- **Câmaras**: imagem em direto das câmaras de CCTV (toca para ver em ecrã inteiro)
- **Agenda**: eventos de hoje e de amanhã (Google Calendar, iCloud, Outlook…)

O ecrã é um **mosaico**: os blocos enchem o ecrã todo e as letras crescem com eles. Há **14 temas** (Original, macOS claro, macOS escuro, Mosaico, Vidro aurora, Néon espacial, StandBy, Pastel, Terminal retro, Pôr do sol, Oceano, Synthwave, Claro, Cyberpunk), cada um com a sua letra, estilo de blocos, cores e fundo animado, e em cada bloco podes mudar o tamanho das letras, o alinhamento e o que se mostra. Quando o PC de jogos desliga, o telemóvel pode apagar o ecrã sozinho.

Tudo se configura num **painel de admin** (`/admin`) com um **editor visual**: vês o telemóvel ao vivo, arrastas os blocos, puxas o canto para mudar o tamanho e tocas num bloco para mudar a cor, o título e as opções. Também configuras IPs, localidade do tempo, calendários, câmaras, coluna de música e intervalos. Quando carregas em **Guardar**, o telemóvel atualiza sozinho.

---

## Como funciona

```
 ┌──────────────┐      ┌───────────────────────── servidor ubuntusv2026 (Portainer) ─────────────────────────┐
 │  Telemóvel   │◄────►│  dashboardmobile (Node.js)                                                          │
 │  (Fully      │  WS  │   ├─ /        dashboard                                                             │
 │   Kiosk)     │      │   ├─ /admin   painel de admin (com password)                                        │
 └──────┬───────┘      │   └─ junta os dados de:                                                             │
        │              │        • /proc e /sys do servidor  → CPU, RAM, rede, discos, temperatura           │
        │ vídeo        │        • socket do Docker          → stacks do Portainer                          │
        ▼              │        • Open-Meteo (internet)     → tempo                                        │
 ┌──────────────┐      │        • ESP32 192.168.0.80        → temperatura e humidade da sala               │
 │   go2rtc     │◄─────┤        • LibreHardwareMonitor      → PC de jogos                                  │
 │  (câmaras)   │ RTSP │        • links iCal                → agenda                                       │
 └──────────────┘      │  mosquitto (MQTT, opcional para o sensor)                                          │
                       └─────────────────────────────────────────────────────────────────────────────────────┘
```

O telemóvel só abre uma página web. Todo o trabalho é feito no servidor.

---

## O que precisas

| Peça | O que é preciso | Guia |
|---|---|---|
| Servidor Ubuntu | Docker + Portainer (já tens) e a rede `networksv2026` | [docs/instalacao-servidor.md](docs/instalacao-servidor.md) |
| Telemóvel | Android com a **app do dashboard** ([descarregar APK](https://github.com/NunesDanielPT/dashboardmobile/releases/latest/download/dashboardmobile.apk)) e um carregador | [docs/app-android.md](docs/app-android.md) |
| Sensor da sala | ESP32 + sensor **SHT31** (ou DHT22) + Arduino IDE | [docs/sensor-esp32.md](docs/sensor-esp32.md) |
| PC de jogos | **LibreHardwareMonitor** com o servidor web ligado | [docs/pc-gaming.md](docs/pc-gaming.md) |
| Agenda | O link iCal secreto de cada calendário | [docs/calendario.md](docs/calendario.md) |
| Câmaras | Câmaras com RTSP (ex.: Dahua). O go2rtc já vem na stack | [docs/cameras.md](docs/cameras.md) |
| Ligar o PC | Wake-on-LAN ativo na BIOS e no Windows, PC ligado por cabo | [docs/ligar-pc.md](docs/ligar-pc.md) |
| Música | Coluna Sonos ou IKEA Symfonisk na rede de casa | [docs/musica.md](docs/musica.md) |
| Tempo | Nada: usa o Open-Meteo (grátis, sem chave). Escolhes a localidade no admin | — |

Não precisas de ter tudo pronto para começar: o que ainda não estiver configurado aparece como “por configurar” ou “desligado”.

---

## Arranque rápido

1. **Portainer** → *Stacks* → *Add stack* → *Repository*
   - Repository URL: `https://github.com/NunesDanielPT/dashboardmobile`
   - Compose path: `docker-compose.yml`
   - Variáveis de ambiente `ADMIN_PASSWORD` (password do admin) e `WOL_TOKEN` (um texto qualquer)
2. *Deploy the stack*.
3. No computador, abre `http://IP-DO-SERVIDOR:8090/admin` e configura o que quiseres.
4. No telemóvel, instala a [app Android](https://github.com/NunesDanielPT/dashboardmobile/releases/latest/download/dashboardmobile.apk) e mete o endereço `http://IP-DO-SERVIDOR:8090`.

Os passos ao pormenor estão em [docs/instalacao-servidor.md](docs/instalacao-servidor.md).

### Portas usadas no servidor

| Porta | Serviço |
|---|---|
| 8090 | Dashboard e painel de admin (muda com `DASHBOARD_PORTA`) |
| 1883 | Mosquitto (MQTT), só se usares o sensor em modo MQTT |
| 1984 | go2rtc: interface web e vídeo das câmaras |
| 8554, 8555 | go2rtc: RTSP e WebRTC |
| 9099 | Ajudante de Wake-on-LAN (só aceita pedidos com o `WOL_TOKEN`) |

---

## Estrutura do projeto

```
dashboardmobile/
├── docker-compose.yml        stack para o Portainer (dashboard + ajudante WoL + mosquitto + go2rtc)
├── Dockerfile
├── .env.example              variáveis de ambiente
├── servidor/                 backend em Node.js
│   ├── index.js              servidor web, WebSocket e agendamento das fontes
│   ├── config.js             configuração (guardada em /dados/config.json)
│   ├── historico.js          histórico guardado em /dados/historico.json
│   ├── wol-ajudante.js       ajudante de Wake-on-LAN (corre na rede do servidor)
│   └── fontes/               uma fonte de dados por ficheiro
│       ├── sistema.js        CPU, RAM, rede, discos, temperatura, consumo
│       ├── docker.js         stacks do Portainer
│       ├── tempo.js          previsão do Open-Meteo
│       ├── sala.js           sensor ESP32 (HTTP ou MQTT)
│       ├── gaming.js         LibreHardwareMonitor
│       ├── calendario.js     links iCal
│       ├── sonos.js          coluna Sonos / Symfonisk
│       ├── wol.js            pacote mágico para ligar o PC
│       └── cameras.js        regista as câmaras no go2rtc
├── publico/                  o que o browser carrega
│   ├── index.html            dashboard do telemóvel
│   ├── css/dashboard.css
│   ├── js/                   fundos animados, ícones, widgets e ligação ao servidor
│   └── admin/                painel de admin
├── android/                  app Android (ecrã inteiro, apagar/acender o ecrã); APK em Releases
├── esp32/                    firmware do relógio/sensor da sala (Arduino)
└── docs/                     guias de instalação
```

Para criar widgets novos, vê [docs/widgets.md](docs/widgets.md).

---

## Desenvolver no teu computador

Precisas do **Node.js 20 ou mais recente**.

**No teu computador (pasta do projeto):**
```bash
npm install
HOST_PROC=/proc HOST_SYS=/sys HOST_ROOT=/ ADMIN_PASSWORD=teste npm run dev
```
Abre `http://localhost:3000` (dashboard) e `http://localhost:3000/admin` (admin).
Em Windows ou macOS, os dados do servidor (CPU, RAM…) não aparecem porque não há `/proc`; o resto funciona.

---

## O que fica guardado

Tudo fica no volume `dashboardmobile_dashboard_dados` (pasta `/dados` dentro do container), por isso sobrevive a atualizações, reinícios e falhas de luz:

| Ficheiro | O que tem |
|---|---|
| `config.json` | toda a configuração do painel de admin |
| `historico.json` | média por minuto de cada valor (sala, servidor, rede, PC de jogos, temperatura exterior) durante X dias (7 por omissão, até 90) e as últimas leituras de cada fonte |

O histórico é gravado de minuto a minuto e quando a stack é parada. Para o ver no telemóvel, usa o widget **Gráfico de histórico** (escolhes a métrica e o período no admin).

Para fazer uma cópia de segurança:

**No servidor (ubuntusv2026), terminal:**
```bash
docker cp dashboardmobile:/dados ./dashboardmobile-backup
```

## Segurança

- O painel de admin pede password (`ADMIN_PASSWORD`). Muda a password padrão `mudaisto`.
- O socket do Docker é montado **só para leitura**: o dashboard vê as stacks mas não mexe nelas.
- Os links RTSP das câmaras e os links iCal ficam só no servidor e nunca são enviados para o telemóvel.
- Foi pensado para a rede de casa (ou pela VPN). Não abras estas portas para a internet.
