# Música: Spotify e coluna Sonos (IKEA Symfonisk)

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

## Spotify (qualquer dispositivo)

Com o Spotify ligado, o widget mostra e controla o que está a tocar **em qualquer dispositivo**: PC, telemóvel, coluna, TV. Controlar (tocar, pausar, mudar, volume) exige **Spotify Premium**; sem Premium o widget só mostra o que está a tocar.

Faz-se uma vez:

1. Abre <https://developer.spotify.com/dashboard>, entra com a tua conta e carrega em **Create app**.
   - **App name:** `Dashboard` (a descrição pode ser qualquer coisa)
   - **Redirect URIs:** `http://127.0.0.1:8090/callback` → **Add**
   - **Which API/SDKs:** marca **Web API**
   - Aceita os termos e **Save**.
2. Na app criada, abre **Settings** e copia o **Client ID**.
3. No admin do dashboard, **Música (Spotify / Sonos)**: cola o **Client ID** e carrega em **Guardar**.
4. Carrega em **Ligar ao Spotify**. Abre a página do Spotify a pedir autorização: aceita.
5. O browser vai para uma página que **não abre** (`http://127.0.0.1:8090/callback?code=…`). É normal: o Spotify só aceita endereços `127.0.0.1` sem HTTPS. Copia o endereço completo da barra de cima, cola-o no campo “Endereço da página que não abriu” e carrega em **Concluir ligação**.
6. Deve aparecer “Ligado à conta …”. A partir daqui o dashboard renova a ligação sozinho.

Em **De onde vem a música**:
- **Automático:** usa o Spotify se estiver a tocar; senão mostra a coluna Sonos.
- **Só Spotify** ou **Só a coluna Sonos**.

Os dados da ligação ficam em `/dados/spotify.json` no servidor e nunca vão para o telemóvel.

## Colunas agrupadas

Se tiveres várias colunas num grupo, usa o IP da coluna principal do grupo (a que aparece primeiro na app Sonos).
