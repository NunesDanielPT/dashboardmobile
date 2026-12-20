# Instalar no servidor (Portainer)

## O que tem de estar instalado

- Ubuntu com **Docker** e **Portainer** a funcionar
- A rede Docker **`networksv2026`** criada

Se a rede ainda não existir:

**No servidor (ubuntusv2026), terminal:**
```bash
docker network create networksv2026
```

## 1. Criar a stack

1. Abre o Portainer → **Stacks** → **Add stack**.
2. Nome: `dashboardmobile`.
3. Escolhe **Repository**:
   - **Repository URL:** `https://github.com/NunesDanielPT/dashboardmobile`
   - **Repository reference:** `refs/heads/main`
   - **Compose path:** `docker-compose.yml`
   - Se o repositório for privado, ativa **Authentication** e usa o teu utilizador do GitHub e um *Personal Access Token*.
4. Em **Environment variables** acrescenta:

   | Nome | Valor |
   |---|---|
   | `ADMIN_PASSWORD` | a password que queres para o `/admin` |
   | `DASHBOARD_PORTA` | `8290` (ou outra porta livre) |
   | `WOL_TOKEN` | um texto qualquer (protege o ajudante que liga o PC) |

5. Carrega em **Deploy the stack**. Da primeira vez demora 1 a 2 minutos porque constrói a imagem.

Ficam a correr quatro containers: `dashboardmobile`, `dashboardmobile-wol`, `dashboardmobile-mosquitto` e `dashboardmobile-go2rtc`.

## 2. Confirmar que está a funcionar

- Dashboard: `http://IP-DO-SERVIDOR:8290`
- Admin: `http://IP-DO-SERVIDOR:8290/admin` (o utilizador pode ser qualquer um, por exemplo `admin`; a password é a do `ADMIN_PASSWORD`)

No admin, a secção **Estado das ligações** mostra o que está a funcionar e, quando algo falha, porquê.

Para ver os registos:

**No servidor (ubuntusv2026), terminal:**
```bash
docker logs -f dashboardmobile
```

## 3. Atualizar para a versão mais recente

No Portainer → **Stacks** → `dashboardmobile` → **Pull and redeploy**. A imagem do dashboard é sempre construída no servidor a partir do código do GitHub (não existe para descarregar); a opção **Re-pull image** só serve para atualizar as imagens do Mosquitto e do go2rtc.

Também podes ligar a opção **GitOps updates** na stack para o Portainer ir buscar as alterações ao GitHub sozinho.

A configuração fica guardada no volume `dashboardmobile_dashboard_dados`, por isso não se perde nas atualizações.

## Porque é que o container monta /proc, /sys e /

Para mostrar os dados **do servidor** (e não do container), o dashboard lê:

| Montagem | Para quê |
|---|---|
| `/proc → /host/proc` (só leitura) | CPU, RAM, rede, uptime |
| `/sys → /host/sys` (só leitura) | temperatura do CPU e consumo em watts |
| `/ → /host/root` (só leitura) | espaço livre nos discos |
| `/var/run/docker.sock` (só leitura) | lista de stacks e o estado dos containers |

Para acrescentar um disco no widget **Discos**, vai a **Admin → Servidor** e mete o caminho onde ele está montado no servidor (por exemplo `/mnt/dados`).

## Problemas comuns

| Sintoma | O que fazer |
|---|---|
| `network networksv2026 declared as external, but could not be found` | Cria a rede (passo inicial). |
| `pull access denied for dashboardmobile` | Atualiza para a versão mais recente do repositório (o compose já tem `pull_policy: build`). |
| Uma porta já está ocupada (`port is already allocated`) | Muda a variável dessa porta na stack (`DASHBOARD_PORTA`, `MQTT_PORTA`, `GO2RTC_PORTA`, `RTSP_PORTA`, `WEBRTC_PORTA` ou `WOL_PORTA`) e faz Pull and redeploy. |
| “Tempo: fetch failed” no admin | O servidor não tem internet ou o DNS falha. Testa com `docker exec dashboardmobile wget -qO- https://api.open-meteo.com`. |
| A temperatura do servidor aparece “—” | O kernel não expõe o sensor. **No servidor (ubuntusv2026):** `sudo apt install lm-sensors && sudo sensors-detect`. |
| O consumo aparece “—” | Normal em computadores sem bateria. No MacBook aparece através da bateria. |
