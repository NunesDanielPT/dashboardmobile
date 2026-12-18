# Ligar o PC de jogos pelo telemóvel (Wake-on-LAN)

O widget **PC de jogos: botão para ligar** envia um “pacote mágico” pela rede que acorda o PC. **Só liga, nunca desliga**, por isso não há perigo de o desligares sem querer.

Para funcionar, o PC tem de:
- estar ligado à rede **por cabo** (Wake-on-LAN não funciona por Wi-Fi);
- ter sido desligado normalmente (Iniciar → Encerrar). Se cortares a corrente na tomada ou na régua, a placa de rede deixa de estar à escuta.

## 1. BIOS (MSI B560M PRO-VDH)

**No PC de jogos:**

1. Liga o PC e carrega várias vezes na tecla **Delete** até abrir a BIOS (Click BIOS 5).
2. Se abrir no modo simples (EZ Mode), carrega em **F7** para o modo avançado.
3. **Settings → Advanced → Power Management Setup**
   - **ErP Ready:** `Disabled` (se estiver ligado, a placa corta a energia da rede quando o PC desliga)
4. **Settings → Advanced → Wake Up Event Setup**
   - **Resume By PCI-E Device** (ou **Resume By Onboard LAN**, conforme a versão da BIOS): `Enabled`
5. Carrega em **F10** e confirma para guardar e sair.

Os nomes podem variar ligeiramente entre versões da BIOS. Procura sempre “ErP” e “Wake Up Event”.

## 2. Windows 11

**No PC de jogos (Windows 11):**

1. **Gestor de Dispositivos** (botão direito no Iniciar) → **Adaptadores de rede** → a placa de rede com cabo (por exemplo “Realtek PCIe GbE Family Controller” ou “Intel Ethernet”) → **Propriedades**.
2. Separador **Gestão de energia**:
   - ☑ Permitir que este dispositivo acorde o computador
   - ☑ Permitir apenas que um pacote mágico acorde o computador
3. Separador **Avançadas** (os nomes dependem da placa):
   - **Wake on Magic Packet:** `Enabled`
   - **Shutdown Wake-On-Lan** (Realtek): `Enabled`
   - **WOL & Shutdown Link Speed** (Realtek): `10 Mbps First`
   - **Energy Efficient Ethernet / Green Ethernet:** `Disabled`
4. Desliga o **Arranque rápido**, que impede o Wake-on-LAN de funcionar depois de encerrar:
   **Painel de Controlo → Opções de energia → Escolher o que fazem os botões de energia → Alterar definições que estão atualmente indisponíveis** → desmarca **Ativar arranque rápido** → **Guardar alterações**.

Também podes desligar o arranque rápido com um comando:

**No PC de jogos (Windows 11), PowerShell como administrador:**
```powershell
powercfg /hibernate off
```

## 3. Saber o endereço MAC

**No PC de jogos (Windows 11), PowerShell:**
```powershell
Get-NetAdapter -Physical | Where-Object Status -eq Up | Format-Table Name, MacAddress, LinkSpeed
```

Copia o **MacAddress** da placa com cabo (algo como `04-7C-16-AB-CD-EF`).

## 4. Configurar no dashboard

1. **Admin → PC de jogos → Ligar o PC pelo telemóvel**
   - **Endereço MAC:** o que copiaste
   - **Endereço de broadcast:** `192.168.0.255` (a tua rede é 192.168.0.x)
2. **Guardar**.
3. Em **Admin → Ecrã**, põe o widget **PC de jogos: botão para ligar** numa página.

Na stack, define também a variável `WOL_TOKEN` com um texto qualquer (é igual para o dashboard e para o ajudante).

## 5. Testar

1. Encerra o PC (Iniciar → Encerrar).
2. Espera uns 10 segundos e carrega em **Ligar o PC** no telemóvel.
3. O PC deve arrancar em poucos segundos. O botão mostra “A ligar…” e passa a “Ligado” quando o LibreHardwareMonitor responder.

Também podes testar a partir do servidor:

**No servidor (ubuntusv2026), terminal:**
```bash
sudo apt install -y wakeonlan
wakeonlan -i 192.168.0.255 04:7C:16:AB:CD:EF
```

## Como funciona por dentro

Um container numa rede Docker normal não consegue enviar broadcast para a rede de casa. Por isso a stack tem um pequeno serviço, `dashboardmobile-wol`, que corre na rede do próprio servidor (`network_mode: host`) e só sabe fazer uma coisa: enviar o pacote mágico quando o dashboard lho pede (com o `WOL_TOKEN`).

## Problemas comuns

| Sintoma | O que fazer |
|---|---|
| O PC não liga depois de “Encerrar” | Confirma o **Arranque rápido** desligado e o **ErP** desativado na BIOS. |
| Só liga se tiver sido suspenso, não depois de encerrar | Falta o **Shutdown Wake-On-Lan** nas propriedades avançadas da placa ou o ErP está ativo. |
| As luzes da placa de rede ficam apagadas com o PC desligado | A placa não está alimentada: ErP ativo ou régua desligada. |
| “Falta o endereço MAC no admin” | Preenche o MAC em **Admin → PC de jogos**. |
| No admin, “Ligar o PC” diz “ajudante indisponível” | Confirma que o container `dashboardmobile-wol` está a correr e que o `WOL_TOKEN` é igual nos dois serviços. |
