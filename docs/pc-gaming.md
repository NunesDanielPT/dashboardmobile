# PC de jogos (LibreHardwareMonitor)

O dashboard lê os sensores do PC através do servidor web do **LibreHardwareMonitor**, que fica em `http://IP-DO-PC:8085/data.json`.

## 1. Instalar

**No PC de jogos (Windows 11):**

1. Descarrega a versão mais recente em <https://github.com/LibreHardwareMonitor/LibreHardwareMonitor/releases> (o `.zip`).
2. Extrai para uma pasta fixa, por exemplo `C:\Programas\LibreHardwareMonitor`.
3. Abre o `LibreHardwareMonitor.exe` **como administrador** (é preciso para ler as temperaturas do CPU).

## 2. Ligar o servidor web

No LibreHardwareMonitor:

1. **Options → Remote Web Server → Run** (fica com um visto).
2. Em **Options → Remote Web Server → Port**, confirma a porta **8085**.
3. Liga também:
   - **Options → Start Minimized**
   - **Options → Minimize To Tray**
   - **Options → Run On Windows Startup**

Testa no browser do próprio PC: `http://localhost:8085` deve mostrar a árvore de sensores.

## 3. Abrir a porta na firewall

**No PC de jogos (Windows 11), PowerShell como administrador:**
```powershell
New-NetFirewallRule -DisplayName "LibreHardwareMonitor 8085" -Direction Inbound -Protocol TCP -LocalPort 8085 -Action Allow -Profile Private
```

A rede de casa tem de estar definida como **Privada** no Windows (Definições → Rede e Internet → propriedades da ligação).

Testa a partir do servidor:

**No servidor (ubuntusv2026), terminal:**
```bash
curl -s http://IP-DO-PC:8085/data.json | head -c 300
```

## 4. IP fixo para o PC

Para o IP não mudar, reserva-o no router (DHCP → reserva de endereço pelo MAC do PC). Vê o IP atual com:

**No PC de jogos (Windows 11), PowerShell:**
```powershell
ipconfig
```

## 5. Configurar no admin

Em **Admin → PC de jogos**: ativa, mete o IP e a porta 8085, e carrega em **Guardar**.

Quando o PC está desligado, os widgets mostram “PC desligado”.

## Sobre os FPS

O LibreHardwareMonitor não mede FPS. Para isso seria preciso o MSI Afterburner com o RivaTuner, o que fica como ideia para uma versão futura.
