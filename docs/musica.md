# Música: coluna Sonos (IKEA Symfonisk) e Spotify

O widget **Música** fala diretamente com a coluna pela rede de casa (API local da Sonos, porta 1400). Mostra o que está a tocar, com a capa, e tem botões para tocar ou pausar, música anterior e seguinte, e volume.

Funciona com tudo o que toca **na coluna**: Spotify Connect (escolher a coluna no Spotify), rádio, Apple Music, etc. Não precisa de conta nem de internet.

## 1. Saber o IP da coluna

Uma destas formas:

- **App Sonos:** Definições → Sistema → Acerca do meu sistema → procura a coluna e o **IP**.
- **Router:** na lista de dispositivos, procura algo como “SYMFONISK” ou “Sonos”.

Reserva esse IP no router (DHCP → reserva de endereço), para não mudar.

Para testar:

**No servidor (ubuntusv2026), terminal:**
```bash
curl -s http://IP-DA-COLUNA:1400/status/zp | head -c 300
```

Se aparecer texto com informação da coluna, está acessível.

## 2. Configurar no dashboard

1. **Admin → Música (Sonos):** ativa, mete o IP e carrega em **Guardar**.
2. **Admin → Ecrã:** põe o widget **Música (coluna Sonos / Spotify)** numa página. Fica melhor em 2×1 ou 2×2.

## Spotify

- **A tocar na coluna (Spotify Connect):** aparece logo no widget e os botões controlam-no. No Spotify, toca no ícone de dispositivos e escolhe a coluna.
- **A tocar no PC ou no telemóvel:** a coluna não sabe o que está a tocar. Para isso seria preciso ligar o dashboard à API do Spotify (conta Premium e uma app criada em developer.spotify.com). Fica como ideia para uma versão futura.

## Colunas agrupadas

Se tiveres várias colunas num grupo, usa o IP da coluna principal do grupo (a que aparece primeiro na app Sonos).
