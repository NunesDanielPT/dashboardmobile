# Câmaras (CCTV)

As câmaras de CCTV enviam vídeo em **RTSP**, que os browsers não conseguem mostrar. O **go2rtc**, que já vem na stack, converte o RTSP para algo que o telemóvel mostra com pouco atraso. O dashboard regista as câmaras no go2rtc sozinho: só tens de as pôr no admin.

## 1. Saber o link RTSP de cada câmara

### Dahua

```
rtsp://UTILIZADOR:PASSWORD@IP-DA-CAMARA:554/cam/realmonitor?channel=1&subtype=1
```

- `subtype=1` é o **substream** (resolução mais baixa). É o recomendado para o telemóvel: gasta menos rede e o servidor não sofre.
- `subtype=0` é o stream principal, em alta resolução.
- Se as câmaras estiverem ligadas a um **NVR/DVR Dahua**, usa o IP do NVR e muda o `channel` (1, 2, 3…) para cada câmara.

### Outras marcas

| Marca | Link típico |
|---|---|
| Hikvision | `rtsp://UTILIZADOR:PASSWORD@IP:554/Streaming/Channels/102` |
| Reolink | `rtsp://UTILIZADOR:PASSWORD@IP:554/h264Preview_01_sub` |
| TP-Link Tapo | `rtsp://UTILIZADOR:PASSWORD@IP:554/stream2` (cria uma conta de câmara na app Tapo) |

Se a password tiver caracteres especiais (`@`, `:`, `/`, `#`), troca-os pela forma codificada: `@` → `%40`, `:` → `%3A`, `/` → `%2F`, `#` → `%23`.

### Testar o link

No PC, com o **VLC**: **Média → Abrir transmissão de rede** → cola o link. Se der imagem, está certo.

## 2. Configurar no admin

Em **Admin → Câmaras**:

1. **Endereço do go2rtc visto pelo telemóvel:** `http://IP-DO-SERVIDOR:8292` (por exemplo `http://192.168.0.221:8292`).
2. **Endereço do go2rtc visto pelo backend:** deixa `http://go2rtc:1984`.
3. **+ Câmara** para cada uma: nome (ex.: “Entrada”) e o link RTSP.
4. Em **Páginas e widgets**, nos widgets **Câmara**, escolhe qual câmara aparece em cada um.
5. **Guardar**.

No telemóvel, toca numa câmara para a ver em ecrã inteiro.

## 3. Confirmar no go2rtc

Abre `http://IP-DO-SERVIDOR:8292` no browser do PC. Deves ver as câmaras na lista e conseguir abrir cada uma.

## Problemas comuns

| Sintoma | O que fazer |
|---|---|
| A câmara não aparece no go2rtc | Vê **Admin → Estado das ligações → Câmaras**. Confirma o link RTSP no VLC. |
| Aparece no go2rtc mas não no telemóvel | Confirma o “endereço visto pelo telemóvel” (tem de ser o IP do servidor, não `go2rtc`). |
| Imagem preta com câmaras H.265 | Muda o substream da câmara para **H.264** na interface da câmara (Dahua: Câmara → Codificação → Sub Stream → Compressão H.264). |
| Atraso grande | Usa o substream (`subtype=1`) e baixa a taxa de bits do substream na câmara. |
